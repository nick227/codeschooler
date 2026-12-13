import { aiGateway, aiStatus, type ConsentScope } from '../ai'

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
