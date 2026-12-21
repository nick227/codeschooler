import { db } from '@code-trainer/db'
import { computeStreaks, evaluateAwards, listSectionsForTrack, listTracks, listProjects, listKnowledgeLessons, getSkill } from '@code-trainer/learning-engine'
import { FollowService } from './FollowService'
import { ProgressService } from './ProgressService'
import { validateCreatorFields, type CreatorFields } from './profileFields'

export const USERNAME_PATTERN = /^[a-z0-9_-]{2,20}$/
export const AVATAR_KEYS = ['spark', 'rocket', 'owl', 'fox', 'cat', 'robot', 'wave', 'leaf', 'bolt', 'star', 'moon', 'gem'] as const

/** Top-level web routes (and server prefixes) a username must never shadow. */
const RESERVED = new Set([
  'profile', 'progress', 'learn', 'projects', 'project', 'interview', 'knowledge', 'admin', 'api', 'auth', 'login',
  'logout', 'register', 'signup', 'settings', 'me', 'users', 'user', 'u', 'home', 'about', 'help', 'support',
  'tracks', 'modes', 'assets', 'static', 'public', 'workspace', 'resume', 'community', 'null', 'undefined',
])

const progressService = new ProgressService()

export function validateUsername(raw: unknown): string {
  const username = typeof raw === 'string' ? raw.trim().toLowerCase() : ''
  if (!USERNAME_PATTERN.test(username)) {
    throw { statusCode: 400, message: 'Username must be 2-20 characters: letters, numbers, _ or -' }
  }
  if (RESERVED.has(username)) throw { statusCode: 400, message: 'That username is reserved' }
  return username
}

/** Seed for a legacy account that has no username yet: its own display name, never an invented word. */
function slugify(seed: string): string {
  const base = seed.toLowerCase().replace(/[^a-z0-9_-]+/g, '').slice(0, 16)
  return USERNAME_PATTERN.test(base) ? base : 'user'
}

const followService = new FollowService()

export class ProfileService {
  /** Aggregate-only activity: counts and dates, never sources, answers or transcripts. */
  async getActivity(userId: string) {
    const weekAgo = new Date(Date.now() - 7 * 86_400_000)
    const [xpEvents, interviewsCompleted, questionsAnswered, questionsCorrect, lessonsRead] = await Promise.all([
      db.xPEvent.findMany({ where: { userId }, select: { amount: true, createdAt: true } }),
      db.interviewSession.count({ where: { userId, status: 'COMPLETED' } }),
      db.questionAttempt.count({ where: { userId } }),
      db.questionAttempt.count({ where: { userId, correct: true } }),
      db.readingProgress.count({ where: { userId, readAt: { not: null } } }),
    ])
    return {
      ...computeStreaks(xpEvents.map((e) => e.createdAt)),
      xpLast7Days: xpEvents.filter((e) => e.createdAt >= weekAgo).reduce((sum, e) => sum + e.amount, 0),
      lastActiveAt: xpEvents.length ? new Date(Math.max(...xpEvents.map((e) => e.createdAt.getTime()))).toISOString() : null,
      interviewsCompleted,
      questionsAnswered,
      questionsCorrect,
      lessonsRead,
    }
  }
  async isAvailable(username: string, selfId?: string) {
    const existing = await db.user.findUnique({ where: { username }, select: { id: true } })
    return !existing || existing.id === selfId
  }

  /** A free, valid username derived from a seed (display name or email local part). */
  async generateUsername(seed: string): Promise<string> {
    const base = slugify(seed)
    for (let i = 0; i < 8; i++) {
      const candidate = i === 0 && !RESERVED.has(base) ? base : `${base}${Math.floor(1000 + Math.random() * 9000)}`
      if (!RESERVED.has(candidate) && (await this.isAvailable(candidate))) return candidate
    }
    return `user${Date.now().toString(36)}`.slice(0, 20)
  }

  /** Legacy accounts predate usernames; assign one lazily on first sign-in read. */
  async ensureUsername<T extends { id: string; username: string | null; displayName: string }>(user: T): Promise<T & { username: string }> {
    if (user.username) return user as T & { username: string }
    const username = await this.generateUsername(user.displayName)
    const updated = await db.user.update({ where: { id: user.id }, data: { username } })
    return { ...user, username: updated.username as string }
  }

  async update(userId: string, patch: CreatorFields & { username?: string; avatarKey?: string | null; isPublic?: boolean; autoShareSolutions?: boolean }) {
    const data: Record<string, unknown> = validateCreatorFields(patch)
    delete data.displayName // Legacy input: the public name is always the username.
    if (patch.featuredEntryId) {
      const entry = await db.communityEntry.findFirst({ where: {
        id: patch.featuredEntryId, authorId: userId, isPublished: true, isHidden: false, kind: { not: 'ACTIVITY' },
      }, select: { id: true } })
      if (!entry) throw { statusCode: 400, message: 'Choose one of your published posts or solutions' }
    }
    if (patch.username !== undefined) {
      const username = validateUsername(patch.username)
      if (!(await this.isAvailable(username, userId))) throw { statusCode: 409, message: 'That username is taken' }
      data.username = username
      data.displayName = username
    }
    if (patch.avatarKey !== undefined) {
      if (patch.avatarKey !== null && !(AVATAR_KEYS as readonly string[]).includes(patch.avatarKey)) {
        throw { statusCode: 400, message: 'Unknown avatar' }
      }
      data.avatarKey = patch.avatarKey
    }
    if (patch.isPublic !== undefined) data.isPublic = Boolean(patch.isPublic)
    // Legacy input is accepted for compatibility but no longer controls sharing.
    data.autoShareSolutions = true
    try {
      const updated = await db.user.update({ where: { id: userId }, data })
      if (patch.isPublic === true) {
        const { syncVerifiedSolutionsForUser } = await import('./verifiedSolutionSync')
        await syncVerifiedSolutionsForUser(userId)
      }
      return updated
    } catch (error: any) {
      if (error?.code === 'P2002') throw { statusCode: 409, message: 'That username is taken' }
      throw error
    }
  }

  /**
   * Allowlist projection: never email, role, drafts, attempts or telemetry.
   * Visitors get 403 for a private profile, so the page can say so; the member's name is already public on
   * what they post. Missing and suspended accounts are 404, and only the owner sees a private profile itself.
   */
  async getPublicProfile(username: string, viewerId?: string) {
    const user = await db.user.findUnique({ where: { username: username.toLowerCase() } })
    const isOwner = Boolean(user && viewerId === user.id)
    if (!user || user.suspendedAt) throw { statusCode: 404, message: 'Profile not found' }
    if (!user.isPublic && !isOwner) throw { statusCode: 403, message: 'This profile is private' }
    const [summary, activity, follows] = await Promise.all([
      progressService.getSummary(user.id),
      this.getActivity(user.id),
      followService.counts(user.id, viewerId),
    ])
    const progress = await progressService.listProgress(user.id)
    const completed = new Set(progress.filter((row) => row.status === 'COMPLETED').map((row) => row.challengeId))
    const curriculumProgress = listTracks().map((track) => {
      const ids = new Set(listSectionsForTrack(track.id).flatMap((section) => section.lessons.flatMap((lesson) => lesson.challenges.map((challenge) => challenge.id))))
      return { id: track.id, title: track.title, sectionId: track.sectionIds[0] ?? '', completed: [...ids].filter((id) => completed.has(id)).length, total: ids.size }
    }).filter((track) => track.total > 0 && track.completed > 0)
    const challengeIds = new Set(listTracks().flatMap((track) => listSectionsForTrack(track.id)
      .flatMap((section) => section.lessons.flatMap((lesson) => lesson.challenges.map((challenge) => challenge.id)))))
    const projects = listProjects().filter((project) => project.application && project.milestones.length > 0)
    const shippedCount = projects.filter((project) => project.milestones.every((milestone) => completed.has(milestone.challenge.id))).length
    const knowledgeIds = new Set(listKnowledgeLessons().map((lesson) => lesson.id))
    const reading = await db.readingProgress.findMany({ where: { userId: user.id, readAt: { not: null } }, select: { lessonId: true } })
    const publishedSolutionCount = await db.communityEntry.count({ where: { authorId: user.id, isPublished: true, isHidden: false, kind: { in: ['CHALLENGE_SOLUTION', 'PROJECT_SOLUTION'] } } })
    const skills = new Map<string, Set<string>>()
    for (const track of listTracks()) for (const section of listSectionsForTrack(track.id)) for (const lesson of section.lessons) for (const challenge of lesson.challenges) {
      for (const skillId of challenge.skills) {
        const ids = skills.get(skillId) ?? new Set<string>()
        ids.add(challenge.id)
        skills.set(skillId, ids)
      }
    }
    const learningSkills = [...skills].map(([id, ids]) => ({
      id,
      label: getSkill(id)?.name ?? id.split(/[._]/).filter(Boolean).slice(-1)[0]!.replace(/^./, (letter) => letter.toUpperCase()),
      completed: [...ids].filter((id) => completed.has(id)).length,
      total: ids.size,
    })).filter((skill) => skill.completed > 0).sort((a, b) => a.label.localeCompare(b.label))
    const learningProgress = {
      challenges: { completed: [...challengeIds].filter((id) => completed.has(id)).length, total: challengeIds.size },
      projects: { completed: shippedCount, total: projects.length },
      knowledge: { read: reading.filter((row) => knowledgeIds.has(row.lessonId)).length, total: knowledgeIds.size },
    }
    const featured = user.featuredEntryId ? await db.communityEntry.findFirst({ where: {
      id: user.featuredEntryId, authorId: user.id, isPublished: true, isHidden: false, kind: { not: 'ACTIVITY' },
    }, select: { id: true } }) : null
    return {
      displayName: user.username,
      headline: user.headline,
      bio: user.bio,
      skills: user.skills ?? [],
      links: user.links ?? {},
      featuredEntryId: featured?.id ?? null,
      createdAt: user.createdAt.toISOString(),
      curriculumProgress,
      learningProgress,
      learningSkills,
      publishedSolutionCount,
      shippedCount,
      username: user.username as string,
      avatarKey: user.avatarKey,
      isPublic: user.isPublic,
      isOwner,

      ...follows,
      stats: summary,
      awards: evaluateAwards(summary),
      activity,
    }
  }
}
