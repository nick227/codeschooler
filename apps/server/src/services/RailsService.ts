import { db } from '@code-trainer/db'
import {
  activeCommunityFeatured,
  getInterviewContent,
  getChallengeContext,
  getProjectMilestoneByChallenge,
  getSection,
  listTracks,
  resolveCurriculumLink,
  type CurriculumLink,
} from '@code-trainer/learning-engine'
import { FollowService } from './FollowService'

const followService = new FollowService()
const CONTINUE_LIMIT = 3
const FOLLOWING_LIMIT = 5
const EXCERPT = 90
const MEMBER_LIMIT = 16
const MEMBER_WINDOW_DAYS = 30
const PROMPT_MAX_LENGTH = 160
const CODE_WINDOW_DAYS = 30
const CODE_EXCERPT_LINES = 12
const CODE_MIN_LINES = 3
/** Public rails are identical for every viewer; recompute them at most this often per process. */
const PUBLIC_TTL_MS = 5 * 60_000

export interface FeaturedMember {
  username: string
  avatarKey: string | null
  /** One short stat such as "12 solved", or null when there is nothing worth saying. */
  stat: string | null
}

export interface DailyPrompt {
  id: string
  text: string
  href: string
}

export interface FeaturedCode {
  entryId: string
  author: { username: string; avatarKey: string | null }
  title: string
  href: string | null
  excerpt: string
}

export interface PublicRails {
  featured: CurriculumLink[]
  members: FeaturedMember[]
  prompt: DailyPrompt | null
  code: FeaturedCode | null
}

let publicCache: { at: number; day: string; value: PublicRails; memberIds: Map<string, string> } | undefined

export function resetPublicRailsCache() {
  publicCache = undefined
}

/** Days since the epoch: the daily prompt changes at UTC midnight. */
function dayNumber(now: Date): number {
  return Math.floor(now.getTime() / 86_400_000)
}

/** One authored discussion question per UTC day, chosen deterministically. */
export function dailyPrompt(now = new Date()): DailyPrompt | null {
  const candidates = [...getInterviewContent().items.values()]
    .filter((item) => item.source === 'authored' && item.format === 'short-response' && !item.retired
      && item.interviewer.length <= PROMPT_MAX_LENGTH)
    .sort((a, b) => a.id.localeCompare(b.id))
  if (candidates.length === 0) return null
  const item = candidates[dayNumber(now) % candidates.length]!
  return { id: item.id, text: item.interviewer, href: '/interview' }
}

/** Public, active members ranked by recent completions and posts; quiet members fill the rest, newest first. */
async function featuredMembers(now: Date): Promise<Array<FeaturedMember & { id: string }>> {
  const since = new Date(now.getTime() - MEMBER_WINDOW_DAYS * 86_400_000)
  const visible = { isPublic: true, suspendedAt: null, username: { not: null } }
  const [solved, posts] = await Promise.all([
    db.progress.groupBy({ by: ['userId'], where: { status: 'COMPLETED', completedAt: { gte: since }, user: visible }, _count: { _all: true } }),
    db.communityEntry.groupBy({ by: ['authorId'], where: { kind: 'POST', isPublished: true, isHidden: false, createdAt: { gte: since }, author: visible }, _count: { _all: true } }),
  ])
  const solvedBy = new Map(solved.map((row) => [row.userId, row._count._all]))
  const postsBy = new Map(posts.flatMap((row) => row.authorId ? [[row.authorId, row._count._all] as const] : []))
  const score = (id: string) => (solvedBy.get(id) ?? 0) + 3 * (postsBy.get(id) ?? 0)
  const activeIds = [...new Set([...solvedBy.keys(), ...postsBy.keys()])].sort((a, b) => score(b) - score(a)).slice(0, MEMBER_LIMIT)

  const select = { id: true, username: true, avatarKey: true } as const
  const active = activeIds.length === 0 ? [] : await db.user.findMany({ where: { id: { in: activeIds }, ...visible }, select })
  const quiet = active.length >= MEMBER_LIMIT ? [] : await db.user.findMany({
    where: { id: { notIn: activeIds }, ...visible },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: MEMBER_LIMIT - active.length,
    select,
  })
  const byId = new Map(active.map((user) => [user.id, user]))
  const ordered = [...activeIds.flatMap((id) => byId.get(id) ?? []), ...quiet]
  return ordered.flatMap((user) => {
    if (!user.username) return []
    const solvedCount = solvedBy.get(user.id) ?? 0
    const postCount = postsBy.get(user.id) ?? 0
    const stat = solvedCount > 0 ? `${solvedCount} solved` : postCount > 0 ? `${postCount} ${postCount === 1 ? 'post' : 'posts'}` : null
    return [{ id: user.id, username: user.username, avatarKey: user.avatarKey, stat }]
  })
}

/** The most recent published challenge solution that is not already a river card, by a public author, with enough code to show. */
async function featuredCode(now: Date): Promise<FeaturedCode | null> {
  const rows = await db.communityEntry.findMany({
    where: {
      kind: 'CHALLENGE_SOLUTION',
      isPublished: true,
      isHidden: false,
      showInFeed: false,
      createdAt: { gte: new Date(now.getTime() - CODE_WINDOW_DAYS * 86_400_000) },
      author: { isPublic: true, suspendedAt: null, username: { not: null } },
    },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: 10,
    select: { id: true, curriculumId: true, snapshot: true, author: { select: { username: true, avatarKey: true } } },
  })
  for (const row of rows) {
    const snapshot = row.snapshot as { source?: unknown } | null
    const source = typeof snapshot?.source === 'string' ? snapshot.source : ''
    const lines = source.replace(/\s+$/, '').split('\n')
    if (!row.author?.username || lines.filter((line) => line.trim()).length < CODE_MIN_LINES) continue
    const link = row.curriculumId ? resolveCurriculumLink('challenge', row.curriculumId) : null
    if (!link) continue
    return {
      entryId: row.id,
      author: { username: row.author.username, avatarKey: row.author.avatarKey },
      title: link.title,
      href: link.href,
      excerpt: lines.slice(0, CODE_EXCERPT_LINES).join('\n'),
    }
  }
  return null
}

function excerpt(text: string): string {
  const line = text.replace(/\s+/g, ' ').trim()
  return line.length > EXCERPT ? `${line.slice(0, EXCERPT - 1)}…` : line
}

/** The first challenge, in curriculum order, that the user has not completed; null when every one is done. */
export function firstUnfinishedChallenge(completed: ReadonlySet<string>): CurriculumLink | null {
  for (const track of listTracks()) {
    for (const sectionId of track.sectionIds) {
      for (const lesson of getSection(sectionId)?.lessons ?? []) {
        for (const challenge of lesson.challenges) {
          if (completed.has(challenge.id) || getProjectMilestoneByChallenge(challenge.id)) continue
          const link = resolveCurriculumLink('challenge', challenge.id)
          if (link) return link
        }
      }
    }
  }
  return null
}

export class RailsService {
  /** Same for every viewer, so it is cached here and at the edge for a few minutes. */
  async publicRails(now = new Date()): Promise<PublicRails> {
    const day = now.toISOString().slice(0, 10)
    if (publicCache && publicCache.day === day && now.getTime() - publicCache.at < PUBLIC_TTL_MS) return publicCache.value
    const [ranked, code] = await Promise.all([featuredMembers(now), featuredCode(now)])
    const members = ranked.map(({ id: _id, ...member }) => member)
    const value = { featured: activeCommunityFeatured(now), members, prompt: dailyPrompt(now), code }
    publicCache = { at: now.getTime(), day, value, memberIds: new Map(ranked.map((member) => [member.id, member.username])) }
    return value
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

    // Nothing in progress: point at the next unfinished challenge so the rail is never empty.
    const startHere = continueItems.length > 0 ? null : firstUnfinishedChallenge(new Set((await db.progress.findMany({
      where: { userId, status: 'COMPLETED' },
      select: { challengeId: true },
    })).map((row) => row.challengeId)))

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

    // Member ids come from the public rails cache, so this needs no extra query.
    await this.publicRails()
    const followedMembers = [...(publicCache?.memberIds ?? new Map<string, string>())]
      .flatMap(([memberId, username]) => followingIds.includes(memberId) ? [username] : [])

    return {
      followedMembers,
      profile: { username: user.username, avatarKey: user.avatarKey, followerCount: counts.followerCount, followingCount: counts.followingCount },
      continue: continueItems,
      startHere,
      followingActivity,
    }
  }
}
