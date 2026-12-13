import { AuthService } from '../services/AuthService'
import { capabilitiesFor } from '../plugins/capabilities'

const authService = new AuthService()

const COOKIE = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: (process.env.NODE_ENV === 'production' ? 'none' : 'lax') as 'none' | 'lax',
  path: '/',
  maxAge: 30 * 24 * 60 * 60,
}

function toPublicUser(user: { id: string; email: string; displayName: string; createdAt: Date }) {
  return { id: user.id, email: user.email, displayName: user.displayName, createdAt: user.createdAt.toISOString() }
}

export async function register(request: any, reply: any) {
  const { user, token } = await authService.register(request.body)
  reply.setCookie('token', token, COOKIE)
  return reply.status(201).send({ data: toPublicUser(user) })
}

export async function login(request: any, reply: any) {
  const { user, token } = await authService.login(request.body)
  reply.setCookie('token', token, COOKIE)
  return reply.send({ data: toPublicUser(user) })
}

export async function logout(request: any, reply: any) {
  const token = request.cookies?.token ?? request.headers.authorization?.replace('Bearer ', '')
  if (token) await authService.logout(token)
  reply.clearCookie('token', { path: '/' })
  return reply.send({ data: null })
}

/** The signed-in user, with only the administrative capabilities their role grants (never the role itself). */
export async function getCurrentUser(request: any, reply: any) {
  return reply.send({ data: { ...toPublicUser(request.user), capabilities: capabilitiesFor(request.user.role) } })
}
