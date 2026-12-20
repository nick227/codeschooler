import { ProfileService, validateUsername } from '../services/ProfileService'
import { optionalUser } from '../plugins/security'
import { FollowService } from '../services/FollowService'

const profileService = new ProfileService()
const followService = new FollowService()

/** Anonymous-friendly: a viewer session only unlocks the owner view. */
export async function getUserProfile(request: any, reply: any) {
  reply.header('Cache-Control', 'private, no-store')
  const viewer = await optionalUser(request)
  return reply.send({ data: await profileService.getPublicProfile(request.params.username, viewer?.id) })
}

export async function checkUsernameAvailable(request: any, reply: any) {
  const username = validateUsername(request.query.username)
  const viewer = await optionalUser(request)
  return reply.send({ data: { username, available: await profileService.isAvailable(username, viewer?.id) } })
}

export async function updateMyProfile(request: any, reply: any) {
  const user = await profileService.update(request.user.id, request.body)
  return reply.send({
    data: {
      username: user.username as string,
      avatarKey: user.avatarKey,
      isPublic: user.isPublic,
      autoShareSolutions: user.autoShareSolutions,
    },
  })
}

export async function followProfile(request: any, reply: any) {
  return reply.send({ data: await followService.follow(request.user.id, request.params.username) })
}

export async function unfollowProfile(request: any, reply: any) {
  return reply.send({ data: await followService.unfollow(request.user.id, request.params.username) })
}
