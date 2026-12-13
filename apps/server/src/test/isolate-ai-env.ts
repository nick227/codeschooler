// Server tests load the repository .env, which in development may enable the
// real AI provider (docs/28). Tests must never make paid requests, so every
// AI_* and OPENAI_* setting is removed before any test builds the app. Tests
// that need AI build their gateway from an explicit configuration.
for (const key of Object.keys(process.env)) {
  if (key.startsWith('AI_') || key.startsWith('OPENAI_')) delete process.env[key]
}
