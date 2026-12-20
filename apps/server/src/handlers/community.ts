import { CommunityService, type CommunityListQuery } from '../services/CommunityService'
import { RailsService } from '../services/RailsService'
import { optionalUser } from '../plugins/security'

const communityService = new CommunityService()

export async function listCommunityEntries(request: any, reply: any) {
  reply.header('Cache-Control', 'private, no-store')
  const viewer = await optionalUser(request)
  return reply.send({ data: await communityService.list(request.query as CommunityListQuery, viewer?.id) })
}

export async function createCommunityPost(request: any, reply: any) {
  const entry = await communityService.createPost(request.user.id, request.body)
  return reply.code(201).send({ data: entry })
}

export async function listMyCommunityEntries(request: any, reply: any) {
  return reply.send({ data: await communityService.listMine(request.user.id, request.query) })
}

export async function getCommunityEntry(request: any, reply: any) {
  reply.header('Cache-Control', 'private, no-store')
  const viewer = await optionalUser(request)
  return reply.send({ data: await communityService.getDetail(request.params.entryId, viewer?.id) })
}

export async function updateCommunityEntry(request: any, reply: any) {
  return reply.send({
    data: await communityService.updateOwnedEntry(request.user.id, request.params.entryId, request.body),
  })
}

export async function deleteCommunityEntry(request: any, reply: any) {
  await communityService.deletePost(request.user.id, request.params.entryId)
  return reply.code(204).send()
}

export async function likeCommunityEntry(request: any, reply: any) {
  return reply.send({ data: await communityService.like(request.user.id, request.params.entryId) })
}

export async function unlikeCommunityEntry(request: any, reply: any) {
  return reply.send({ data: await communityService.unlike(request.user.id, request.params.entryId) })
}

export async function listCommunityComments(request: any, reply: any) {
  reply.header('Cache-Control', 'private, no-store')
  const viewer = await optionalUser(request)
  return reply.send({
    data: await communityService.listComments(request.params.entryId, viewer?.id, request.query),
  })
}

export async function createCommunityComment(request: any, reply: any) {
  const comment = await communityService.createComment(request.user.id, request.params.entryId, request.body)
  return reply.code(201).send({ data: comment })
}

export async function deleteCommunityComment(request: any, reply: any) {
  return reply.send({
    data: await communityService.deleteComment(request.user.id, request.params.entryId, request.params.commentId),
  })
}

const railsService = new RailsService()

export async function getCommunityRails(_request: any, reply: any) {
  // Featured picks change only per deploy or schedule day; let browsers and the edge reuse them briefly.
  reply.header('cache-control', 'public, max-age=300')
  return reply.send({ data: await railsService.publicRails() })
}

export async function getMyCommunityRails(request: any, reply: any) {
  reply.header('cache-control', 'private, no-store')
  return reply.send({ data: await railsService.personalRails(request.user.id) })
}
