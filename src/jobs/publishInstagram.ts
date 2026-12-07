import type { Payload, TaskConfig } from 'payload'
import { POST_STATUS } from '@/lib/instagramConstants'
import { checkPending, publishPost } from '@/lib/instagramPost'

// A piece more than this late is not published on its own (a stopped clock once posted at midnight)
const MAX_DELAY_MS = 2 * 60 * 60 * 1000
// A piece left "publishing" without a container this long was cut off (a restart mid-publish)
const STALE_MS = 30 * 60 * 1000
const CLOCK_INTERVAL_MS = 10 * 60 * 1000
// A round that takes longer than this is abandoned, so the next ones still run (one hung round stopped the old clock)
const ROUND_TIMEOUT_MS = 8 * 60 * 1000

/**
 * One round of the clock:
 * 1. pieces Instagram was still processing are published if ready (or failed if they errored);
 * 2. approved pieces whose time has come are sent, up to 2 hours late;
 * 3. pieces cut off mid-publish are marked as failed, to be checked on Instagram by hand.
 */
export async function runInstagramRound(payload: Payload) {
  const now = Date.now()

  const { docs: inProgress } = await payload.find({
    collection: 'instagram-posts',
    where: { status: { equals: POST_STATUS.PUBLISHING } },
    depth: 2,
    limit: 20,
  })
  for (const post of inProgress) {
    if (post.result?.containerId) {
      await checkPending(payload, post)
    } else if (now - new Date(post.updatedAt).getTime() > STALE_MS) {
      await payload.update({
        collection: 'instagram-posts',
        id: post.id,
        data: {
          status: POST_STATUS.FAILED,
          result: { error: 'La publicación se cortó (el servidor se reinició). Fijate en Instagram si salió antes de reintentar.' },
        },
      })
    }
  }

  const { docs: due } = await payload.find({
    collection: 'instagram-posts',
    where: { and: [{ status: { equals: POST_STATUS.APPROVED } }, { scheduledAt: { less_than_equal: new Date(now).toISOString() } }] },
    sort: 'scheduledAt',
    depth: 2,
    limit: 5,
  })
  let published = 0
  for (const post of due) {
    if (new Date(post.scheduledAt).getTime() < now - MAX_DELAY_MS) {
      await payload.update({
        collection: 'instagram-posts',
        id: post.id,
        data: {
          status: POST_STATUS.FAILED,
          result: { error: 'No salió a su hora y pasaron más de 2 horas. Elegí otra hora y aprobala de nuevo, o usá "Publicar ahora".' },
        },
      })
      payload.logger.warn(`Instagram: piece ${post.id} skipped, more than 2 hours late`)
      continue
    }
    const result = await publishPost(payload, post)
    if (result.published) published++
  }
  return { published }
}

const timeout = (ms: number) =>
  new Promise<never>((_, reject) => setTimeout(() => reject(new Error(`round took more than ${ms / 60000} minutes`)), ms).unref())

/**
 * The clock that publishes: a round at minute 0, 10, 20… of every hour, started when the server boots
 * (src/instrumentation-node.ts). It replaces Payload's job autoRun, which started only when a request
 * first initialized Payload and stopped for good if one round never finished (3–6/12/2026).
 * Each round is capped, errors are logged, and the next round is always scheduled.
 */
let clockStarted = false

export function startInstagramClock(payload: Payload) {
  if (clockStarted) return
  clockStarted = true
  let running = false

  const round = async () => {
    if (running) return
    running = true
    try {
      await Promise.race([runInstagramRound(payload), timeout(ROUND_TIMEOUT_MS)])
    } catch (error) {
      payload.logger.error(`Instagram clock: ${error instanceof Error ? error.message : error}`)
    } finally {
      running = false
    }
  }

  const scheduleNext = () => {
    const delay = CLOCK_INTERVAL_MS - (Date.now() % CLOCK_INTERVAL_MS) + 1000
    setTimeout(() => {
      scheduleNext()
      void round()
    }, delay).unref()
  }

  scheduleNext()
  void round()
  payload.logger.info('Instagram clock started')
}

// Kept registered so the jobs tables keep their type; nothing schedules it anymore
export const publishInstagramTask: TaskConfig<{ input: Record<string, never>; output: { published: number } }> = {
  slug: 'publishInstagram',
  label: 'Publicar en Instagram',
  retries: 0,
  handler: async ({ req }) => ({ output: await runInstagramRound(req.payload) }),
}
