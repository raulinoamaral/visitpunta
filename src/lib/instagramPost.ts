import { APIError, type Payload, type PayloadRequest } from 'payload'
import { MAX_CAPTION, POST_KINDS, POST_STATUS, type PostKind } from '@/lib/instagramConstants'
import { containerState, finishPublish, startPublish, type PublishInput } from '@/lib/instagramPublish'
import type { InstagramMedia, InstagramPost } from '@/payload-types'

/** Shared by the approval hook, the 10-minute clock and the "Publicar ahora" endpoint. */

type MediaRow = { file?: number | { id: number } | null }
type Publishable = { kind?: string | null; caption?: string | null; media?: MediaRow[] | null }

// A piece must be publishable as it is: the right number and type of files for its kind
export async function assertPublishable(data: Publishable, req: PayloadRequest) {
  const rows = data.media ?? []
  const ids = rows.map((row) => (typeof row.file === 'object' ? row.file?.id : row.file)).filter(Boolean) as number[]
  if (ids.length === 0) throw new APIError('Falta la imagen o el video.', 400)

  const { docs } = await req.payload.find({
    collection: 'instagram-media',
    where: { id: { in: ids } },
    depth: 0,
    limit: ids.length,
    req,
  })
  const videos = docs.filter((doc) => doc.mimeType?.startsWith('video/')).length
  const kind = data.kind as PostKind

  // A reel is one video, plus optionally one image used as its cover
  if (kind === POST_KINDS.REEL && (videos !== 1 || ids.length > 2)) {
    throw new APIError('Un reel lleva un solo video y, si querés, una imagen de portada.', 400)
  }
  if (kind === POST_KINDS.STORY && ids.length !== 1) {
    throw new APIError('Una historia lleva una sola imagen o un solo video.', 400)
  }
  if (kind === POST_KINDS.POST && videos > 0) {
    throw new APIError('Un post lleva solo imágenes. Para video, elegí Reel.', 400)
  }
  if (kind !== POST_KINDS.STORY && (data.caption ?? '').length > MAX_CAPTION) {
    throw new APIError(`El texto pasa los ${MAX_CAPTION} caracteres.`, 400)
  }
}

const QUICK_CHECKS = 6 // right after creating it, a container is checked for half a minute before leaving it to the clock
const QUICK_CHECK_INTERVAL_MS = 5000
const MAX_PROCESSING_MS = 6 * 60 * 60 * 1000 // Instagram keeps a container for 24 hours; after 6 something is wrong

export type PublishOutcome = { published: boolean; pending: boolean; permalink: string | null; error: string | null }

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
const errorText = (error: unknown) => (error instanceof Error ? error.message : String(error))

function publishInput(post: InstagramPost): PublishInput {
  const media = (post.media ?? []).map((row) => {
    const file = row.file as InstagramMedia
    if (!file?.url) throw new Error('Un archivo no tiene URL pública.')
    return { url: file.url, isVideo: Boolean(file.mimeType?.startsWith('video/')) }
  })
  return { account: post.account, kind: post.kind, caption: post.caption, media }
}

async function markFailed(payload: Payload, post: InstagramPost, message: string): Promise<PublishOutcome> {
  payload.logger.error(`Instagram: piece ${post.id} failed: ${message}`)
  await payload.update({
    collection: 'instagram-posts',
    id: post.id,
    data: { status: POST_STATUS.FAILED, result: { ...post.result, error: message } },
  })
  return { published: false, pending: false, permalink: null, error: message }
}

async function finish(payload: Payload, post: InstagramPost, containerId: string): Promise<PublishOutcome> {
  try {
    const { mediaId, permalink } = await finishPublish(publishInput(post), containerId)
    await payload.update({
      collection: 'instagram-posts',
      id: post.id,
      data: {
        status: POST_STATUS.PUBLISHED,
        result: { ...post.result, publishedAt: new Date().toISOString(), permalink, mediaId, error: null },
      },
    })
    return { published: true, pending: false, permalink, error: null }
  } catch (error) {
    return markFailed(payload, post, errorText(error))
  }
}

/**
 * Publishes one piece (loaded with depth 2, so its files carry their URL).
 * It is marked "publishing" first, so the clock never takes it twice. The container Instagram creates
 * is saved on the piece: if Instagram is still processing it after half a minute, the clock finishes
 * the job on a later round (checkPending). It ends "published" with its link, or "failed" with the error.
 */
export async function publishPost(payload: Payload, post: InstagramPost): Promise<PublishOutcome> {
  await payload.update({
    collection: 'instagram-posts',
    id: post.id,
    data: { status: POST_STATUS.PUBLISHING, result: { containerId: null, containerAt: null, error: null } },
  })
  let containerId: string
  try {
    containerId = await startPublish(publishInput(post))
  } catch (error) {
    return markFailed(payload, post, errorText(error))
  }
  const containerAt = new Date().toISOString()
  const updated = await payload.update({
    collection: 'instagram-posts',
    id: post.id,
    data: { result: { containerId, containerAt, error: null } },
    depth: 2,
  })
  for (let attempt = 0; attempt < QUICK_CHECKS; attempt++) {
    const outcome = await checkPending(payload, updated, { final: false })
    if (!outcome.pending) return outcome
    await wait(QUICK_CHECK_INTERVAL_MS)
  }
  payload.logger.info(`Instagram: piece ${post.id} still processing, the clock will publish it when ready`)
  return { published: false, pending: true, permalink: null, error: null }
}

// A piece in "publishing" with a container: publish it if Instagram is done, fail it if it errored or took too long
export async function checkPending(payload: Payload, post: InstagramPost, { final = true } = {}): Promise<PublishOutcome> {
  const containerId = post.result?.containerId
  if (!containerId) return markFailed(payload, post, 'La pieza quedó publicándose sin contenedor de Instagram. Fijate en Instagram si salió antes de reintentar.')
  try {
    const status = await containerState(post.account, containerId)
    if (status.state === 'ready') return finish(payload, post, containerId)
    if (status.state === 'error') return markFailed(payload, post, status.detail)
    const startedAt = new Date(post.result?.containerAt ?? post.updatedAt).getTime()
    if (final && Date.now() - startedAt > MAX_PROCESSING_MS) {
      return markFailed(payload, post, `Instagram no terminó de procesar el archivo en 6 horas. Contenedor ${containerId}, última respuesta: ${status.detail}`)
    }
    return { published: false, pending: true, permalink: null, error: null }
  } catch (error) {
    // A network hiccup while checking is not a failure: the next round checks again
    payload.logger.warn(`Instagram: could not check piece ${post.id}: ${errorText(error)}`)
    return { published: false, pending: true, permalink: null, error: null }
  }
}
