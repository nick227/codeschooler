import Fastify, { type FastifyInstance } from 'fastify'
import cookie from '@fastify/cookie'
import cors from '@fastify/cors'
import swagger from '@fastify/swagger'
import swaggerUi from '@fastify/swagger-ui'
import openapiGlue from 'fastify-openapi-glue'
import { load } from 'js-yaml'
import { readFileSync } from 'fs'
import { resolve } from 'path'
import * as handlers from './handlers'
import * as security from './plugins/security'
import { newRequestId, operationIndex, registerAdminAudit } from './plugins/audit'

export const SPEC_PATH = resolve(__dirname, '../../../packages/api-spec/openapi.yaml')

export function loadOpenApiSpec(): object {
  return load(readFileSync(SPEC_PATH, 'utf-8')) as object
}

export async function buildApp(options: { docs?: boolean } = {}): Promise<FastifyInstance> {
  // Request ids are always generated here: a client-supplied id is never trusted (it is recorded in the audit trail).
  const server = Fastify({ logger: options.docs !== false, genReqId: newRequestId, requestIdHeader: false })
  const spec = loadOpenApiSpec()
  const enableDocs = options.docs ?? process.env.NODE_ENV !== 'production'

  await server.register(cors, {
    origin: process.env.CORS_ORIGIN ?? 'http://localhost:5173',
    credentials: true,
  })
  await server.register(cookie)

  if (enableDocs) {
    await server.register(swagger, { openapi: spec })
    await server.register(swaggerUi, { routePrefix: '/docs' })
  }

  server.setErrorHandler((error, _request, reply) => {
    if (error.validation) {
      return reply.status(400).send({ error: 'Validation failed', details: error.validation })
    }
    // A refused security requirement: report the handler's own reason (401 or 403).
    const refusal = (error as { errors?: Array<{ statusCode?: number; message?: string }> }).errors?.find((entry) => entry?.statusCode === error.statusCode && entry.message)
    if (error.name === 'Unauthorized' && refusal) {
      return reply.status(error.statusCode ?? 401).send({ error: refusal.message })
    }
    if (error.statusCode) {
      // Lower-case codes are ours (e.g. AI 'consent-required'); framework codes are upper-case.
      const code = (error as { code?: unknown }).code
      return reply.status(error.statusCode).send({ error: error.message, ...(typeof code === 'string' && /^[a-z][a-z-]+$/.test(code) ? { code } : {}) })
    }
    if ((error as { code?: string }).code === 'P2025') {
      return reply.status(404).send({ error: 'Not found' })
    }
    if ((error as { code?: string }).code === 'P2002') {
      return reply.status(409).send({ error: 'Already exists' })
    }
    server.log.error(error)
    return reply.status(500).send({ error: 'Internal server error' })
  })

  // Résumé uploads are base64 JSON (2 MB file ≈ 2.7 MB body); every other route keeps the default limit.
  server.addHook('onRoute', (route) => {
    if (route.url === '/resume' && route.method === 'PUT') route.bodyLimit = 3 * 1024 * 1024
  })

  registerAdminAudit(server, operationIndex(spec as Parameters<typeof operationIndex>[0]))

  await server.register(openapiGlue, {
    specification: SPEC_PATH,
    service: handlers,
    securityHandlers: security,
    noAdditional: true,
  } as {
    specification: string
    service: typeof handlers
    securityHandlers: typeof security
    noAdditional: boolean
  })

  server.get('/health', async () => ({ status: 'ok' }))
  return server
}
