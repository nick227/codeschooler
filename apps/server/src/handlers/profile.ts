import { ProfileService, validateUsername } from '../services/ProfileService'
import { optionalUser } from '../plugins/security'

const profileService = new ProfileService()

/** Anonymous-friendly: a viewer session only unlocks the owner view. */
export async function getUserProfile(request: any, reply: any) {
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
