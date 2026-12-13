import { randomUUID } from 'node:crypto'
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { db } from '@code-trainer/db'

// Administrative audit trail (docs/31). Records, for every administrative
// operation that changes something and every refused administrative request:
// actor, time, action (operationId), resource (path, no query string),
// status, result and the server-generated request id. Never records request
// bodies, query strings, responses or credentials. Successful reads are not
// recorded. Rows are only ever inserted.

const MUTATING = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

export type AuditResult = 'succeeded' | 'denied' | 'failed'

export function auditResult(statusCode: number): AuditResult {
  if (statusCode === 401 || statusCode === 403) return 'denied'
  return statusCode < 400 ? 'succeeded' : 'failed'
}

/** operationId by "METHOD /fastify/:path", from the OpenAPI spec. */
export function operationIndex(spec: { paths: Record<string, Record<string, { operationId?: string }>> }): Map<string, string> {
  const index = new Map<string, string>()
  for (const [path, methods] of Object.entries(spec.paths)) {
    for (const [method, operation] of Object.entries(methods)) {
      if (operation?.operationId) index.set(`${method.toUpperCase()} ${path.replace(/\{([^}]+)\}/g, ':$1')}`, operation.operationId)
    }
  }
  return index
}

export function registerAdminAudit(server: FastifyInstance, operations: Map<string, string>) {
  // Every response carries the id the audit trail records.
  server.addHook('onSend', async (request: FastifyRequest, reply: FastifyReply) => {
    reply.header('x-request-id', request.id)
  })

  server.addHook('onResponse', async (request: FastifyRequest, reply: FastifyReply) => {
    const route = request.routeOptions?.url
    if (!route?.startsWith('/admin')) return
    const action = operations.get(`${request.method} ${route}`)
    if (!action) return
    const result = auditResult(reply.statusCode)
    if (!MUTATING.has(request.method) && result !== 'denied') return
    const actor = (request as FastifyRequest & { auditActor?: { id: string; role: string } }).auditActor
    try {
      await db.adminAuditEvent.create({
        data: {
          requestId: String(request.id).slice(0, 64),
          actorId: actor?.id ?? null,
          actorRole: actor?.role ?? null,
          source: 'api',
          action,
          method: request.method,
          resource: request.url.split('?')[0]!.slice(0, 255),
          statusCode: reply.statusCode,
          result,
        },
      })
    } catch (error) {
      // The response has already been sent; record the failure without its content.
      request.log.error({ requestId: request.id, action, err: (error as Error).message }, 'admin audit write failed')
    }
  })
}

export const newRequestId = () => randomUUID()
