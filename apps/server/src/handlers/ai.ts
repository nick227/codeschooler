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

// ── Administration (docs/28 §7): ledger data only. The ADMIN role is enforced
// centrally by bearerAuth from the OpenAPI security requirement.

export async function getAdminAiUsage(request: any, reply: any) {
  const period = request.query?.period
  if (period !== undefined && !isPeriod(period)) return reply.status(400).send({ error: 'period must be YYYY-MM' })
  return reply.send({ data: await aiUsageReport(aiGateway(), period) })
}

export async function listAdminAiLedger(request: any, reply: any) {
  const query = request.query ?? {}
  return reply.send({ data: await aiLedger({ period: query.period, feature: query.feature, status: query.status, cursor: query.cursor, limit: query.limit === undefined ? undefined : Number(query.limit) }) })
}
