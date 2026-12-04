/**
 * Runs once when the server boots. Payload starts the Instagram clock (jobs.autoRun) only when it is
 * first initialized, and most visits are answered from cache without touching Payload, so after a
 * restart the clock could stay off for hours. The Node-only part lives in its own file so the edge
 * bundle never compiles Payload (the runtime check must wrap the import for that).
 */
export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { startPayload } = await import('./instrumentation-node')
    await startPayload()
  }
}
