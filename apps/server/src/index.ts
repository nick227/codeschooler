import { buildApp } from './app'
import { syncCommunityActivity } from './services/communityActivity'

async function main() {
  const server = await buildApp()
  await server.listen({
    port: Number(process.env.PORT ?? 3001),
    host: '0.0.0.0',
  })
  // Non-fatal: the river can catch up on the next boot.
  syncCommunityActivity().catch((error: unknown) => server.log.error({ err: error }, 'Community activity sync failed'))
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
