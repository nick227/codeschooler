import { db } from '@code-trainer/db'

/** Roles an operation may require, as declared in the OpenAPI spec. Mirrors Prisma's UserRole. */
export const USER_ROLES = ['LEARNER', 'CONTENT_EDITOR', 'ADMIN'] as const
export type UserRole = (typeof USER_ROLES)[number]

/**
 * The one authorization check for every operation. The OpenAPI spec declares
 * requirements as `security: [{ bearerAuth: [ROLE, ...] }]`: an empty list
 * means any signed-in user; otherwise the user must hold one of the listed
 * roles. Runs before the handler, so a refused request never reaches it.
 */
export async function bearerAuth(request: any, _reply: any, roles: unknown) {
  const token = request.cookies?.token ?? request.headers.authorization?.replace('Bearer ', '')

  if (!token) throw { statusCode: 401, message: 'Unauthorized' }

  const session = await db.session.findUnique({
    where: { token },
    include: { user: true },
  })

  if (!session || session.expiresAt < new Date()) {
    throw { statusCode: 401, message: 'Session expired' }
  }

  // Known before any refusal below, so the audit trail can name who was denied.
  request.auditActor = { id: session.user.id, role: session.user.role }

  if (session.user.suspendedAt) {
    throw { statusCode: 403, message: 'Account suspended' }
  }

  const required = Array.isArray(roles) ? (roles as string[]) : []
  if (required.length > 0 && !required.includes(session.user.role)) {
    throw { statusCode: 403, message: 'You do not have permission to do this' }
  }

  request.user = session.user
}

/** Returns a valid user when credentials are present, otherwise undefined. */
export async function optionalUser(request: any) {
  const token = request.cookies?.token ?? request.headers.authorization?.replace('Bearer ', '')
  if (!token) return undefined
  const session = await db.session.findUnique({ where: { token }, include: { user: true } })
  if (!session || session.expiresAt < new Date() || session.user.suspendedAt) return undefined
  return session.user
}
