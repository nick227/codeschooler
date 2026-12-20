import { CommunityService, type CommunityListQuery } from '../services/CommunityService'
import { optionalUser } from '../plugins/security'

const communityService = new CommunityService()

export async function listCommunityEntries(request: any, reply: any) {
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
  const viewer = await optionalUser(request)
  return reply.send({ data: await communityService.getDetail(request.params.entryId, viewer?.id) })
}

export async function updateCommunityEntry(request: any, reply: any) {
  return reply.send({
    data: await communityService.updateOwnedEntry(request.user.id, request.params.entryId, request.body),
  })
}

export async function likeCommunityEntry(request: any, reply: any) {
  return reply.send({ data: await communityService.like(request.user.id, request.params.entryId) })
}

export async function unlikeCommunityEntry(request: any, reply: any) {
  return reply.send({ data: await communityService.unlike(request.user.id, request.params.entryId) })
}

export async function listCommunityComments(request: any, reply: any) {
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
