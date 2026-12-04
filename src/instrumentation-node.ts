import { getPayload } from 'payload'
import config from '@payload-config'

// Initializing Payload starts its job clock; only the production server publishes (INSTAGRAM_PUBLISH)
export async function startPayload() {
  if (process.env.INSTAGRAM_PUBLISH !== 'true') return
  const payload = await getPayload({ config })
  payload.logger.info('Instagram: publishing clock started at server boot')
}
