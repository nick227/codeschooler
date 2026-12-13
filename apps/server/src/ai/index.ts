import { AiGateway } from './gateway'
import { AI_FEATURES, type ConsentScope } from './types'

export * from './types'
export { AiGateway, evidenceKey, renderInput, stableStringify } from './gateway'
export { loadAiConfig } from './config'
export { registerMockScript, MockProvider } from './providers/mock'

let shared: AiGateway | undefined
/** The process-wide gateway, configured from the environment on first use. */
export function aiGateway(): AiGateway {
  shared ??= new AiGateway()
  return shared
}
/** Tests swap in a gateway with their own config and provider. */
export function setAiGateway(gateway: AiGateway | undefined) {
  shared = gateway
}

export async function aiStatus(userId: string, gateway = aiGateway()) {
  const consents = await gateway.consents(userId)
  const features = await Promise.all(AI_FEATURES.map(async (feature) => ({
    feature,
    available: gateway.isAvailable(feature, userId),
    usedToday: await gateway.usedToday(userId, feature),
    dailyQuota: gateway.policy(feature).dailyQuota,
    consent: gateway.policy(feature).consent as ConsentScope[],
  })))
  return { enabled: gateway.config.enabled, features, consents }
}
export * from './assessment'
