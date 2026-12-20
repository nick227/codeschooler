import { db } from '@code-trainer/db'

/** New follows allowed per user per rolling day; a guard against follow spam. */
export const DAILY_FOLLOW_LIMIT = 200

export interface FollowState {
  followerCount: number
  followingCount: number
  isFollowing: boolean
}

async function findFollowable(username: string) {
  const user = await db.user.findUnique({
    where: { username: username.toLowerCase() },
    select: { id: true, isPublic: true, suspendedAt: true },
  })
  // Private and suspended profiles look missing, exactly as on GET /users/{username}.
  if (!user || !user.isPublic || user.suspendedAt) throw { statusCode: 404, message: 'Profile not found' }
  return user
}

export class FollowService {
  async counts(userId: string, viewerId?: string): Promise<FollowState> {
    const [followerCount, followingCount, viewerFollows] = await Promise.all([
      db.userFollow.count({ where: { followingId: userId, follower: { isPublic: true, suspendedAt: null } } }),
      db.userFollow.count({ where: { followerId: userId, following: { isPublic: true, suspendedAt: null } } }),
      viewerId && viewerId !== userId
        ? db.userFollow.findUnique({ where: { followerId_followingId: { followerId: viewerId, followingId: userId } } })
        : null,
    ])
    return { followerCount, followingCount, isFollowing: Boolean(viewerFollows) }
  }

  /** Idempotent: following someone you already follow succeeds without counting against the limit. */
  async follow(viewerId: string, username: string): Promise<FollowState> {
    const target = await findFollowable(username)
    if (target.id === viewerId) throw { statusCode: 400, message: 'You cannot follow yourself' }
    const existing = await db.userFollow.findUnique({
      where: { followerId_followingId: { followerId: viewerId, followingId: target.id } },
    })
    if (!existing) {
      const recent = await db.userFollow.count({
        where: { followerId: viewerId, createdAt: { gte: new Date(Date.now() - 86_400_000) } },
      })
      if (recent >= DAILY_FOLLOW_LIMIT) throw { statusCode: 429, message: 'You have followed many people today. Try again tomorrow.' }
      await db.userFollow.createMany({ data: [{ followerId: viewerId, followingId: target.id }], skipDuplicates: true })
    }
    return this.counts(target.id, viewerId)
  }

  /** Idempotent: unfollowing someone you do not follow succeeds. */
  async unfollow(viewerId: string, username: string): Promise<FollowState> {
    const target = await findFollowable(username)
    await db.userFollow.deleteMany({ where: { followerId: viewerId, followingId: target.id } })
    return this.counts(target.id, viewerId)
  }
}
