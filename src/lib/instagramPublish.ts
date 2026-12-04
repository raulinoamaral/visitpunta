import { ACCOUNTS, POST_KINDS, type AccountHandle, type PostKind } from './instagramConstants'

/**
 * Publishes to Instagram through the Graph API (Facebook login path, like scripts/instagram/stats.mjs).
 * Each account needs its id and a page token with instagram_content_publish:
 * IG_USER_ID / IG_ACCESS_TOKEN (visitpunta) and IG_USER_ID_BR / IG_ACCESS_TOKEN_BR (visitpunta.br).
 * Instagram downloads every file from its public URL, so media must already be in Spaces.
 */

const API = 'https://graph.facebook.com/v23.0'
const POLL_INTERVAL_MS = 5000
const POLL_ATTEMPTS = 180 // up to 15 minutes: a reel took more than 5 to process (3/12/2026)
const PUBLISH_CHECK_DELAY_MS = 10000

export type PublishMedia = { url: string; isVideo: boolean }
export type PublishInput = { account: AccountHandle; kind: PostKind; caption?: string | null; media: PublishMedia[] }
export type PublishResult = { mediaId: string; permalink: string | null }

type Credentials = { userId: string; token: string }

function credentials(account: AccountHandle): Credentials {
  const suffix = account === ACCOUNTS.BRAZIL ? '_BR' : ''
  const userId = process.env[`IG_USER_ID${suffix}`]
  const token = process.env[`IG_ACCESS_TOKEN${suffix}`]
  if (!userId || !token) throw new Error(`Faltan IG_USER_ID${suffix} o IG_ACCESS_TOKEN${suffix} en el servidor.`)
  return { userId, token }
}

async function call(auth: Credentials, method: 'GET' | 'POST', pathname: string, params: Record<string, string>) {
  const { token } = auth
  const body = new URLSearchParams({ ...params, access_token: token })
  const url = method === 'GET' ? `${API}/${pathname}?${body}` : `${API}/${pathname}`
  // Never cached: Next.js caches server fetches, and a cached "IN_PROGRESS" status would repeat forever
  const res = await fetch(url, method === 'POST' ? { method, body, cache: 'no-store' } : { cache: 'no-store' })
  const json = await res.json()
  if (json.error) throw new Error(describeError(json.error))
  return json
}

type GraphError = { message?: string; error_user_msg?: string; code?: number; error_subcode?: number }

// The readable text for the admin, plus Instagram's code and technical message to know which step failed
function describeError({ message, error_user_msg: userMessage, code, error_subcode: subcode }: GraphError) {
  const detail = [code && `código ${code}`, subcode && `subcódigo ${subcode}`, message].filter(Boolean).join(', ')
  return userMessage ? `${userMessage} (${detail})` : detail || 'Error desconocido de Instagram'
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

// A container can only be published once Instagram finished downloading and processing it
async function waitUntilReady(auth: Credentials, containerId: string) {
  let last = ''
  for (let attempt = 0; attempt < POLL_ATTEMPTS; attempt++) {
    const response = await call(auth, 'GET', containerId, { fields: 'status_code,status' })
    const { status_code: status, status: detail } = response
    last = JSON.stringify(response)
    // Logged on the first poll and every minute after it, to see in the server logs what Instagram answers
    if (attempt % 12 === 0) console.info(`Instagram: container ${containerId}, poll ${attempt + 1}: ${last}`)
    if (status === 'FINISHED') return
    if (status === 'ERROR' || status === 'EXPIRED') throw new Error(`Instagram no pudo procesar el archivo: ${detail ?? status}`)
    await wait(POLL_INTERVAL_MS)
  }
  // The last answer goes into the error, so it shows in the admin without reading the logs
  throw new Error(`Instagram tardó demasiado en procesar el archivo. Contenedor ${containerId}, última respuesta: ${last}`)
}

async function createContainer(auth: Credentials, params: Record<string, string>) {
  const { id } = await call(auth, 'POST', `${auth.userId}/media`, params)
  return id as string
}

function mediaParam(item: PublishMedia): Record<string, string> {
  return item.isVideo ? { video_url: item.url } : { image_url: item.url }
}

async function buildContainer(auth: Credentials, { kind, caption, media }: PublishInput) {
  const text: Record<string, string> = caption?.trim() ? { caption: caption.trim() } : {}

  if (kind === POST_KINDS.STORY) {
    return createContainer(auth, { media_type: 'STORIES', ...mediaParam(media[0]) })
  }
  if (kind === POST_KINDS.REEL) {
    // A reel's first video is the reel; an image next to it is its cover (otherwise Instagram takes the first frame)
    const video = media.find((item) => item.isVideo) ?? media[0]
    const cover = media.find((item) => !item.isVideo)
    return createContainer(auth, {
      media_type: 'REELS',
      video_url: video.url,
      share_to_feed: 'true',
      ...(cover ? { cover_url: cover.url } : {}),
      ...text,
    })
  }
  if (media.length === 1) {
    return createContainer(auth, { image_url: media[0].url, ...text })
  }

  const children: string[] = []
  for (const item of media) {
    const child = await createContainer(auth, { ...mediaParam(item), is_carousel_item: 'true' })
    await waitUntilReady(auth, child)
    children.push(child)
  }
  return createContainer(auth, { media_type: 'CAROUSEL', children: children.join(','), ...text })
}

/**
 * Instagram sometimes answers media_publish with an error ("Restringimos ciertas actividades…")
 * although the post went out (3/12/2026). Before calling it a failure, look for it among the
 * account's latest posts: same caption, published after the attempt started.
 */
async function findJustPublished(auth: Credentials, caption: string, since: number) {
  await wait(PUBLISH_CHECK_DELAY_MS)
  const { data } = await call(auth, 'GET', `${auth.userId}/media`, { fields: 'id,caption,timestamp', limit: '5' })
  const items = (data ?? []) as { id: string; caption?: string; timestamp: string }[]
  const match = items.find((item) => (item.caption ?? '').trim() === caption && new Date(item.timestamp).getTime() >= since)
  return match?.id ?? null
}

async function publishContainer(auth: Credentials, containerId: string, input: PublishInput) {
  // A minute of margin for the difference between this server's clock and Instagram's
  const since = Date.now() - 60000
  try {
    const { id } = await call(auth, 'POST', `${auth.userId}/media_publish`, { creation_id: containerId })
    return id as string
  } catch (error) {
    const caption = input.caption?.trim()
    // Stories have no caption and do not show in the media list, so they cannot be checked
    if (!caption || input.kind === POST_KINDS.STORY) throw error
    const found = await findJustPublished(auth, caption, since).catch(() => null)
    if (!found) throw error
    console.warn(`Instagram: media_publish failed but the post is on the account (${found}): ${error instanceof Error ? error.message : error}`)
    return found
  }
}

export async function publishToInstagram(input: PublishInput): Promise<PublishResult> {
  if (input.media.length === 0) throw new Error('La pieza no tiene archivos.')
  const auth = credentials(input.account)

  const containerId = await buildContainer(auth, input)
  await waitUntilReady(auth, containerId)
  const mediaId = await publishContainer(auth, containerId, input)

  // Stories have no permalink; a failure here must not mark a published piece as failed
  let permalink: string | null = null
  try {
    permalink = (await call(auth, 'GET', mediaId, { fields: 'permalink' })).permalink ?? null
  } catch {
    permalink = null
  }
  return { mediaId, permalink }
}
