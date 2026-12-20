import { db } from '@code-trainer/db'
import {
  activeCommunityFeatured,
  getChallengeContext,
  getProjectMilestoneByChallenge,
  resolveCurriculumLink,
  type CurriculumLink,
} from '@code-trainer/learning-engine'
import { FollowService } from './FollowService'

const followService = new FollowService()
const CONTINUE_LIMIT = 3
const FOLLOWING_LIMIT = 5
const EXCERPT = 90

function excerpt(text: string): string {
  const line = text.replace(/\s+/g, ' ').trim()
  return line.length > EXCERPT ? `${line.slice(0, EXCERPT - 1)}…` : line
}

export class RailsService {
  /** Same for every viewer and only changes per deploy or schedule day, so it is cacheable. */
  publicRails(now = new Date()) {
    return { featured: activeCommunityFeatured(now) }
  }

  /** The signed-in viewer's own rail: profile counts, unfinished work, and recent posts by people they follow. */
  async personalRails(userId: string) {
    const user = await db.user.findUniqueOrThrow({ where: { id: userId }, select: { username: true, avatarKey: true } })
    const [counts, progress, follows] = await Promise.all([
      followService.counts(userId),
      db.progress.findMany({
        where: { userId, status: 'IN_PROGRESS' },
        orderBy: { updatedAt: 'desc' },
        take: 20,
        select: { challengeId: true },
      }),
      db.userFollow.findMany({ where: { followerId: userId }, select: { followingId: true } }),
    ])

    const continueItems: CurriculumLink[] = []
    const seen = new Set<string>()
    for (const { challengeId } of progress) {
      const project = getProjectMilestoneByChallenge(challengeId)?.project
      const link = project
        ? resolveCurriculumLink('project', project.id)
        : getChallengeContext(challengeId) ? resolveCurriculumLink('challenge', challengeId) : null
      if (!link || seen.has(`${link.kind}:${link.id}`)) continue
      seen.add(`${link.kind}:${link.id}`)
      continueItems.push(link)
      if (continueItems.length === CONTINUE_LIMIT) break
    }

    const followingIds = follows.map((follow) => follow.followingId)
    const entries = followingIds.length === 0 ? [] : await db.communityEntry.findMany({
      where: {
        authorId: { in: followingIds },
        author: { isPublic: true, suspendedAt: null },
        isPublished: true,
        isHidden: false,
        showInFeed: true,
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: FOLLOWING_LIMIT,
      select: {
        id: true,
        kind: true,
        curriculumId: true,
        title: true,
        hasCustomTitle: true,
        body: true,
        createdAt: true,
        author: { select: { username: true, avatarKey: true } },
      },
    })
    const followingActivity = entries.flatMap((entry) => {
      if (!entry.author?.username) return []
      const subject = entry.kind === 'POST'
        ? null
        : entry.curriculumId ? resolveCurriculumLink(entry.kind === 'PROJECT_SOLUTION' ? 'project' : 'challenge', entry.curriculumId) : null
      const text = entry.hasCustomTitle && entry.title
        ? excerpt(entry.title)
        : entry.body ? excerpt(entry.body) : subject ? `Shared a solution to ${subject.title}` : 'Shared a post'
      return [{
        entryId: entry.id,
        author: { username: entry.author.username, avatarKey: entry.author.avatarKey },
        text,
        createdAt: entry.createdAt.toISOString(),
      }]
    })

    return {
      profile: { username: user.username, avatarKey: user.avatarKey, followerCount: counts.followerCount, followingCount: counts.followingCount },
      continue: continueItems,
      followingActivity,
    }
  }
}
