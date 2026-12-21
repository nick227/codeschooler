import { buildApp } from './app'
import { startCommunityAutoPosts } from './services/communityAutoPosts'
import { syncLegacyVerifiedSolutions } from './services/verifiedSolutionSync'
import { syncCommunityActivity } from './services/communityActivity'

async function main() {
  const server = await buildApp()
  startCommunityAutoPosts(server)
  await server.listen({
    port: Number(process.env.PORT ?? 3001),
    host: '0.0.0.0',
  })
  // Deferred and non-fatal: the sync loads the content cache synchronously, which would block
  // /health right after boot. The river can catch up on the next boot if it fails.
  setTimeout(() => {
    syncLegacyVerifiedSolutions().catch((error: unknown) => server.log.error({ err: error }, 'Verified solution sync failed'))
    syncCommunityActivity().catch((error: unknown) => server.log.error({ err: error }, 'Community activity sync failed'))
  }, 30_000).unref()

  // Railway starts this file with `node` directly, so it runs as PID 1, and PID 1 ignores SIGTERM unless
  // it is handled: without this, every deploy would wait for the platform to force-kill the old container.
  for (const signal of ['SIGTERM', 'SIGINT'] as const) {
    process.once(signal, () => {
      setTimeout(() => process.exit(0), 10_000).unref()
      server.close().finally(() => process.exit(0))
    })
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
