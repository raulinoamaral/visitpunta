import { ACCOUNTS, POST_KINDS, type AccountHandle, type PostKind } from './instagramConstants'

/**
 * Publishes to Instagram through the Graph API (Facebook login path, like scripts/instagram/stats.mjs).
 * Each account needs its id and a page token with instagram_content_publish:
 * IG_USER_ID / IG_ACCESS_TOKEN (visitpunta) and IG_USER_ID_BR / IG_ACCESS_TOKEN_BR (visitpunta.br).
 * Instagram downloads every file from its public URL, so media must already be in Spaces.
 *
 * Publishing happens in two steps, so nothing waits for minutes on Instagram:
 * startPublish creates the container, the clock checks it every 10 minutes (containerState),
 * and finishPublish publishes it once Instagram finished processing (a reel once took more than 15 minutes).
 */

const API = 'https://graph.facebook.com/v23.0'
const REQUEST_TIMEOUT_MS = 60000 // a request that hangs must never stall the clock
const POLL_INTERVAL_MS = 5000
const CHILD_POLL_ATTEMPTS = 60 // carousel items are images: seconds each, five minutes at most
const PUBLISH_CHECK_DELAY_MS = 10000

export type PublishMedia = { url: string; isVideo: boolean }
export type PublishInput = { account: AccountHandle; kind: PostKind; caption?: string | null; media: PublishMedia[] }
export type PublishResult = { mediaId: string; permalink: string | null }
export type ContainerState = { state: 'ready' } | { state: 'processing'; detail: string } | { state: 'error'; detail: string }

type Credentials = { userId: string; token: string }

function credentials(account: AccountHandle): Credentials {
  const suffix = account === ACCOUNTS.BRAZIL ? '_BR' : ''
  const userId = process.env[`IG_USER_ID${suffix}`]
  const token = process.env[`IG_ACCESS_TOKEN${suffix}`]
  if (!userId || !token) throw new Error(`Faltan IG_USER_ID${suffix} o IG_ACCESS_TOKEN${suffix} en el servidor.`)
  return { userId, token }
}

type GraphError = { message?: string; error_user_msg?: string; code?: number; error_subcode?: number }

// The readable text for the admin, plus Instagram's code and technical message to know which step failed
function describeError({ message, error_user_msg: userMessage, code, error_subcode: subcode }: GraphError) {
  const detail = [code && `código ${code}`, subcode && `subcódigo ${subcode}`, message].filter(Boolean).join(', ')
  return userMessage ? `${userMessage} (${detail})` : detail || 'Error desconocido de Instagram'
}

async function call(auth: Credentials, method: 'GET' | 'POST', pathname: string, params: Record<string, string>) {
  const { token } = auth
  const body = new URLSearchParams({ ...params, access_token: token })
  const url = method === 'GET' ? `${API}/${pathname}?${body}` : `${API}/${pathname}`
  // Never cached: Next.js caches server fetches, and a cached "IN_PROGRESS" status would repeat forever
  const options: RequestInit = { cache: 'no-store', signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) }
  const res = await fetch(url, method === 'POST' ? { ...options, method, body } : options)
  const json = await res.json()
  if (json.error) throw new Error(describeError(json.error))
  return json
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

export async function containerState(account: AccountHandle, containerId: string): Promise<ContainerState> {
  const response = await call(credentials(account), 'GET', containerId, { fields: 'status_code,status' })
  const { status_code: status, status: detail } = response
  if (status === 'FINISHED') return { state: 'ready' }
  if (status === 'ERROR' || status === 'EXPIRED') return { state: 'error', detail: `Instagram no pudo procesar el archivo: ${detail ?? status}` }
  return { state: 'processing', detail: JSON.stringify(response) }
}

// Only carousel items are waited for here: the carousel container cannot be created before they are ready
async function waitForChild(auth: Credentials, containerId: string) {
  for (let attempt = 0; attempt < CHILD_POLL_ATTEMPTS; attempt++) {
    const { status_code: status, status: detail } = await call(auth, 'GET', containerId, { fields: 'status_code,status' })
    if (status === 'FINISHED') return
    if (status === 'ERROR' || status === 'EXPIRED') throw new Error(`Instagram no pudo procesar una imagen: ${detail ?? status}`)
    await wait(POLL_INTERVAL_MS)
  }
  throw new Error(`Instagram tardó demasiado en procesar una imagen del carrusel (contenedor ${containerId}).`)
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
    await waitForChild(auth, child)
    children.push(child)
  }
  return createContainer(auth, { media_type: 'CAROUSEL', children: children.join(','), ...text })
}

// Step 1: hands the files to Instagram and returns the container to check later
export async function startPublish(input: PublishInput): Promise<string> {
  if (input.media.length === 0) throw new Error('La pieza no tiene archivos.')
  return buildContainer(credentials(input.account), input)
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

// Step 2: publishes a container Instagram already finished processing
export async function finishPublish(input: PublishInput, containerId: string): Promise<PublishResult> {
  const auth = credentials(input.account)
  // A minute of margin for the difference between this server's clock and Instagram's
  const since = Date.now() - 60000
  let mediaId: string
  try {
    mediaId = (await call(auth, 'POST', `${auth.userId}/media_publish`, { creation_id: containerId })).id
  } catch (error) {
    const caption = input.caption?.trim()
    // Stories have no caption and do not show in the media list, so they cannot be checked
    if (!caption || input.kind === POST_KINDS.STORY) throw error
    const found = await findJustPublished(auth, caption, since).catch(() => null)
    if (!found) throw error
    console.warn(`Instagram: media_publish failed but the post is on the account (${found}): ${error instanceof Error ? error.message : error}`)
    mediaId = found
  }

  // Stories have no permalink; a failure here must not mark a published piece as failed
  let permalink: string | null = null
  try {
    permalink = (await call(auth, 'GET', mediaId, { fields: 'permalink' })).permalink ?? null
  } catch {
    permalink = null
  }
  return { mediaId, permalink }
}
