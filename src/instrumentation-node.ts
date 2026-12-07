import { getPayload } from 'payload'
import config from '@payload-config'
import { startInstagramClock } from './jobs/publishInstagram'

// Only the production server publishes (INSTAGRAM_PUBLISH): a local server on the same database never does
export async function startPayload() {
  if (process.env.INSTAGRAM_PUBLISH !== 'true') return
  const payload = await getPayload({ config })
  startInstagramClock(payload)
}
