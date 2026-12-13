import { aiGateway, aiStatus, type ConsentScope } from '../ai'
import { aiLedger, aiUsageReport, isPeriod } from '../ai/admin'

const userId = (request: any) => request.user.id as string

export async function getAiStatus(request: any, reply: any) {
  return reply.send({ data: await aiStatus(userId(request)) })
}
export async function grantAiConsent(request: any, reply: any) {
  await aiGateway().grantConsent(userId(request), request.params.scope as ConsentScope)
  return reply.send({ data: await aiStatus(userId(request)) })
}
export async function revokeAiConsent(request: any, reply: any) {
  await aiGateway().revokeConsent(userId(request), request.params.scope as ConsentScope)
  return reply.send({ data: await aiStatus(userId(request)) })
}

// ── Administration (docs/28 §7): administrators only, ledger data only ───────

function forbidden(request: any, reply: any): boolean {
  if (request.user?.role === 'ADMIN') return false
  void reply.status(403).send({ error: 'Administrator access required' })
  return true
}

export async function getAdminAiUsage(request: any, reply: any) {
  if (forbidden(request, reply)) return reply
  const period = request.query?.period
  if (period !== undefined && !isPeriod(period)) return reply.status(400).send({ error: 'period must be YYYY-MM' })
  return reply.send({ data: await aiUsageReport(aiGateway(), period) })
}

export async function listAdminAiLedger(request: any, reply: any) {
  if (forbidden(request, reply)) return reply
  const query = request.query ?? {}
  return reply.send({ data: await aiLedger({ period: query.period, feature: query.feature, status: query.status, cursor: query.cursor, limit: query.limit === undefined ? undefined : Number(query.limit) }) })
}
