import { buildApp } from './app'
import { syncLegacyVerifiedSolutions } from './services/verifiedSolutionSync'
import { syncCommunityActivity } from './services/communityActivity'

async function main() {
  const server = await buildApp()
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
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
