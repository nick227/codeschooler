import { db, Prisma } from '@code-trainer/db'
import { cumulativeSolutionFiles, getChallenge, getProject, getProjectMilestoneByChallenge } from '@code-trainer/learning-engine'
import type { CommunityEntryKind } from '@code-trainer/db'
import type { ProjectFileEntry } from '@code-trainer/project-runtime'
import {
  defaultCommunityTitle,
  hashCommunityContent,
  hashProjectCommunityContent,
  matchesProjectReference,
  matchesReferenceSolution,
} from './communityContent'
import {
  normalizeImageUrl,
  parseYouTubeVideoId,
  resolveCommunityLink,
  type ActivityMeta,
  type CommunityLink,
  type CommunityLinkKind,
  type CommunityMedia,
  type PostMeta,
  isAnnouncementMeta,
} from './communityActivity'

const MAX_PAGE_SIZE = 50

type CommunitySort = 'recent' | 'top' | 'comments' | 'mine'

export interface CommunityListQuery {
  authorUsername?: string
  profileSection?: 'media' | 'created' | 'posts'
  kind?: CommunityEntryKind
  curriculumId?: string
  matchesReference?: boolean
  feed?: boolean
  sort?: CommunitySort
  limit?: number
  cursor?: string
}

/**
 * A private profile hides only the profile page. What a member posts, shares or comments stays visible,
 * under their name, while their account is active; system activity has no author.
 */
const ACTIVE_AUTHOR_WHERE = { suspendedAt: null }
const PUBLIC_AUTHOR_WHERE = { isPublic: true, suspendedAt: null }
const VISIBLE_AUTHOR_WHERE: Prisma.CommunityEntryWhereInput = {
  OR: [{ authorId: null }, { author: ACTIVE_AUTHOR_WHERE }],
}
/** A wall post is part of the profile it was written on, so it is shown only while that profile is public and active. */
const VISIBLE_TARGET_WHERE: Prisma.CommunityEntryWhereInput = {
  OR: [{ targetUserId: null }, { target: PUBLIC_AUTHOR_WHERE }],
}
/** Entries anyone may see, like and comment on. */
const PUBLIC_ENTRY_WHERE: Prisma.CommunityEntryWhereInput = {
  isPublished: true,
  isHidden: false,
  OR: [{ authorId: { not: null } }, { kind: 'POST', authorId: null }],
  AND: [VISIBLE_AUTHOR_WHERE, VISIBLE_TARGET_WHERE],
}
const ENTRY_PEOPLE_SELECT = {
  author: { select: { id: true, username: true, avatarKey: true } },
  target: { select: { id: true, username: true, avatarKey: true } },
} as const
const MAX_POST_BODY = 10000
const MAX_POST_MEDIA = 4
const LINK_KINDS: ReadonlySet<string> = new Set(['challenge', 'project', 'knowledge'])

export interface CommunityPostInput {
  targetUsername?: string | null
  title?: string | null
  body?: string | null
  media?: Array<{ type: string; url: string }>
  link?: { kind: string; id: string } | null
}

interface EntryCursor {
  id: string
  createdAt: Date
  likeCount?: number
  commentCount?: number
}

function encodeEntryCursor(entry: EntryCursor, sort: CommunitySort) {
  const metric = sort === 'top' ? 'likeCount' : sort === 'comments' ? 'commentCount' : undefined
  if (metric && typeof entry[metric] !== 'number') throw new Error('A ranked cursor requires its count')
  return Buffer.from(JSON.stringify({
    v: 1,
    sort,
    id: entry.id,
    createdAt: entry.createdAt.toISOString(),
    ...(metric ? { [metric]: entry[metric] } : {}),
  })).toString('base64url')
}

function decodeEntryCursor(value: string, sort: CommunitySort): EntryCursor {
  let parsed: unknown
  try {
    parsed = JSON.parse(Buffer.from(value, 'base64url').toString('utf8'))
  } catch {
    throw { statusCode: 400, message: 'Invalid community cursor' }
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw { statusCode: 400, message: 'Invalid community cursor' }
  }
  const cursor = parsed as Record<string, unknown>
  const createdAt = typeof cursor.createdAt === 'string' ? new Date(cursor.createdAt) : null
  if (
    cursor.v !== 1
    || cursor.sort !== sort
    || typeof cursor.id !== 'string'
    || !cursor.id
    || !createdAt
    || Number.isNaN(createdAt.getTime())
    || (sort === 'top' && (typeof cursor.likeCount !== 'number' || !Number.isSafeInteger(cursor.likeCount) || cursor.likeCount < 0))
    || (sort === 'comments' && (typeof cursor.commentCount !== 'number' || !Number.isSafeInteger(cursor.commentCount) || cursor.commentCount < 0))
  ) {
    throw { statusCode: 400, message: 'Invalid community cursor' }
  }
  return {
    id: cursor.id,
    createdAt,
    ...(sort === 'top' ? { likeCount: cursor.likeCount as number } : {}),
    ...(sort === 'comments' ? { commentCount: cursor.commentCount as number } : {}),
  }
}

function afterEntryCursor(
  cursor: EntryCursor,
  sort: CommunitySort,
  timeField: 'createdAt' | 'activityAt' = 'createdAt',
): Prisma.CommunityEntryWhereInput {
  if (sort === 'top' || sort === 'comments') {
    const metric = sort === 'top' ? 'likeCount' : 'commentCount'
    const count = cursor[metric]!
    return {
      OR: [
        { [metric]: { lt: count } },
        { [metric]: count, createdAt: { lt: cursor.createdAt } },
        { [metric]: count, createdAt: cursor.createdAt, id: { lt: cursor.id } },
      ],
    }
  }
  return {
    OR: [
      { [timeField]: { lt: cursor.createdAt } },
      { [timeField]: cursor.createdAt, id: { lt: cursor.id } },
    ],
  }
}

function afterCommentCursor(cursor: EntryCursor): Prisma.CommunityCommentWhereInput {
  return {
    OR: [
      { createdAt: { gt: cursor.createdAt } },
      { createdAt: cursor.createdAt, id: { gt: cursor.id } },
    ],
  }
}

function titleForEntry(entry: { title: string | null; kind: CommunityEntryKind; curriculumId: string | null; createdAt: Date }) {
  if (entry.title) return entry.title
  if (!entry.curriculumId) return null
  const item = entry.kind === 'CHALLENGE_SOLUTION'
    ? getChallenge(entry.curriculumId)
    : entry.kind === 'PROJECT_SOLUTION'
      ? getProject(entry.curriculumId)
      : undefined
  return item ? defaultCommunityTitle(item.title, entry.createdAt) : null
}

export async function autoPublishChallengeSolution(
  tx: Prisma.TransactionClient,
  userId: string,
  challengeId: string,
  source: string,
  createdAt: Date,
): Promise<void> {
  const challenge = getChallenge(challengeId)
  if (!challenge || getProjectMilestoneByChallenge(challengeId)) return

  const user = await tx.user.findUnique({
    where: { id: userId },
    select: { username: true, isPublic: true, suspendedAt: true },
  })
  if (!user?.username || user.suspendedAt) return

  const contentHash = hashCommunityContent(source)
  const matchesReference = matchesReferenceSolution(source, challenge.authoring.referenceSolution)
  await tx.communityEntry.createMany({
    data: [{
      kind: 'CHALLENGE_SOLUTION',
      curriculumId: challenge.id,
      authorId: userId,
      title: defaultCommunityTitle(challenge.title, createdAt),
      snapshot: { source },
      contentHash,
      matchesReference,
      showInFeed: false,
      activityAt: createdAt,
      createdAt,
    }],
    skipDuplicates: true,
  })
}

export async function autoPublishProjectSolution(
  tx: Prisma.TransactionClient,
  userId: string,
  challengeId: string,
  files: ProjectFileEntry[],
  createdAt: Date,
): Promise<void> {
  const owner = getProjectMilestoneByChallenge(challengeId)
  const project = owner?.project
  if (!project?.application || project.milestones.length === 0) return

  const completedMilestones = await tx.progress.count({
    where: {
      userId,
      challengeId: { in: project.milestones.map((milestone) => milestone.challenge.id) },
      status: 'COMPLETED',
    },
  })
  if (completedMilestones !== project.milestones.length) return

  const user = await tx.user.findUnique({
    where: { id: userId },
    select: { username: true, isPublic: true, suspendedAt: true },
  })
  if (!user?.username || user.suspendedAt) return

  const referenceFiles = cumulativeSolutionFiles(project, project.milestones.length - 1)
    .filter((file) => !file.path.startsWith('/__checks__/'))
  const contentHash = hashProjectCommunityContent(files)
  const matchesReference = matchesProjectReference(files, referenceFiles)
  const projectSnapshot: Prisma.InputJsonObject = {
    files: [...files]
      .sort((left, right) => left.path < right.path ? -1 : left.path > right.path ? 1 : 0)
      .map((file) => ({ path: file.path, content: file.content })),
    entryFile: project.application.entry.js,
  }
  await tx.communityEntry.createMany({
    data: [{
      kind: 'PROJECT_SOLUTION',
      curriculumId: project.id,
      authorId: userId,
      title: defaultCommunityTitle(project.title, createdAt),
      snapshot: projectSnapshot,
      contentHash,
      matchesReference,
      showInFeed: false,
      activityAt: createdAt,
      createdAt,
    }],
    skipDuplicates: true,
  })
}

const PREVIEW_LINES = 8
const PREVIEW_CHARS = 2000

/** The first lines of a solution's code (the entry file for projects), small enough for every river card. */
export function codePreview(kind: CommunityEntryKind, snapshot: Prisma.JsonValue | null) {
  if ((kind !== 'CHALLENGE_SOLUTION' && kind !== 'PROJECT_SOLUTION') || !snapshot || typeof snapshot !== 'object' || Array.isArray(snapshot)) return null
  const value = snapshot as { source?: unknown; files?: Array<{ path?: unknown; content?: unknown }>; entryFile?: unknown }
  let source: string | null = null
  let path: string | null = null
  if (typeof value.source === 'string') source = value.source
  else if (Array.isArray(value.files)) {
    const file = value.files.find((candidate) => candidate.path === value.entryFile) ?? value.files[0]
    if (file && typeof file.content === 'string' && typeof file.path === 'string') {
      source = file.content
      path = file.path
    }
  }
  if (source === null) return null
  const lines = source.replace(/\r\n?/g, '\n').trimEnd().split('\n')
  return { source: lines.slice(0, PREVIEW_LINES).join('\n').slice(0, PREVIEW_CHARS), lineCount: lines.length, path }
}

export class CommunityService {
  async list(query: CommunityListQuery, viewerId?: string) {
    const sort = query.sort ?? 'recent'
    if (query.profileSection && !query.authorUsername) throw { statusCode: 400, message: 'A profile section requires an author' }
    const author = query.authorUsername ? await db.user.findUnique({ where: { username: query.authorUsername.toLowerCase() }, select: { id: true, isPublic: true, suspendedAt: true } }) : null
    if (query.authorUsername && (!author || author.suspendedAt || (!author.isPublic && author.id !== viewerId))) {
      throw { statusCode: 404, message: 'Profile not found' }
    }
    const hasVideo: Prisma.CommunityEntryWhereInput = { meta: { path: '$.media[*].type', array_contains: 'youtube' } }
    if (sort === 'mine' && !viewerId) throw { statusCode: 401, message: 'Sign in to view your solutions' }
    const sectionFilters: Prisma.CommunityEntryWhereInput[] = []
    if (query.profileSection === 'created') sectionFilters.push({ kind: { in: ['CHALLENGE_SOLUTION', 'PROJECT_SOLUTION'] } })
    if (query.profileSection === 'media') sectionFilters.push({ kind: 'POST' }, hasVideo)
    if (query.profileSection === 'posts') sectionFilters.push({ kind: 'POST' }, { OR: [{ NOT: hasVideo }, { meta: { equals: Prisma.AnyNull } }, { meta: { path: '$.media', equals: Prisma.AnyNull } }] })
    if (sort === 'mine') sectionFilters.push({ authorId: viewerId })
    // A profile shows what its owner shared plus the wall posts written on it; the main lists leave wall posts out.
    sectionFilters.push(author
      ? { OR: [{ authorId: author.id, targetUserId: null }, { targetUserId: author.id }] }
      : sort === 'mine' ? {} : { targetUserId: null })
    // The owner also sees their own private entries, but a wall post's author must still be visible.
    sectionFilters.push(author && author.id === viewerId ? { OR: [{ authorId: viewerId }, VISIBLE_AUTHOR_WHERE] } : VISIBLE_AUTHOR_WHERE)
    const where: Prisma.CommunityEntryWhereInput = {
      AND: sectionFilters,
      isPublished: true,
      isHidden: false,
      ...(sort === 'top' || sort === 'comments' ? { NOT: { kind: 'ACTIVITY' } } : {}),
      ...(query.kind ? { kind: query.kind } : {}),
      ...(query.curriculumId ? { curriculumId: query.curriculumId } : {}),
      ...(query.matchesReference === undefined ? {} : { matchesReference: query.matchesReference }),
      ...(query.feed ? { showInFeed: true } : {}),
    }
    const limit = Math.max(1, Math.min(query.limit ?? 20, MAX_PAGE_SIZE))
    const cursor = query.cursor ? decodeEntryCursor(query.cursor, sort) : undefined
    // Newest orders by activityAt so a rollup rises as events arrive; the cursor's time field carries it.
    const timeField = author || sort === 'top' || sort === 'comments' ? 'createdAt' : 'activityAt'
    const rows = await db.communityEntry.findMany({
      where: cursor ? { AND: [where, afterEntryCursor(cursor, sort, timeField)] } : where,
      orderBy: sort === 'top'
        ? [{ likeCount: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }]
        : sort === 'comments'
          ? [{ commentCount: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }]
          : [{ [timeField]: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      select: {
        meta: true,
        eventCount: true,
        activityAt: true,
        id: true,
        kind: true,
        curriculumId: true,
        title: true,
        hasCustomTitle: true,
        matchesReference: true,
        likeCount: true,
        commentCount: true,
        isPublished: true,
        body: true,
        createdAt: true,
        snapshot: true,
        ...ENTRY_PEOPLE_SELECT,
        likes: { where: { userId: viewerId ?? '' }, select: { userId: true } },
      },
    })
    const hasMore = rows.length > limit
    const pageRows = rows.slice(0, limit)
    const actors = await this.resolveActors(pageRows)
    const items = pageRows.map((row) => {
      const item = this.toListItem(row, viewerId, actors)
      return author && !item.hasCustomTitle && item.link ? { ...item, title: item.link.title } : item
    })
    const lastRow = pageRows.at(-1)
    return {
      items,
      nextCursor: hasMore && lastRow
        ? encodeEntryCursor({ ...lastRow, createdAt: timeField === 'activityAt' ? lastRow.activityAt : lastRow.createdAt }, sort)
        : null,
    }
  }

  /** One query for every sample actor on the page; suspended users drop out. */
  private async resolveActors(rows: Array<{ kind: CommunityEntryKind; meta: Prisma.JsonValue | null }>) {
    const ids = new Set<string>()
    for (const row of rows) {
      if (row.kind !== 'ACTIVITY') continue
      for (const id of (row.meta as unknown as ActivityMeta | null)?.actorIds ?? []) ids.add(id)
    }
    if (ids.size === 0) return new Map<string, { username: string; avatarKey: string | null }>()
    const users = await db.user.findMany({
      where: { id: { in: [...ids] }, suspendedAt: null, username: { not: null } },
      select: { id: true, username: true, avatarKey: true },
    })
    return new Map(users.map((user) => [user.id, { username: user.username!, avatarKey: user.avatarKey }]))
  }

  async listMine(userId: string, query: Pick<CommunityListQuery, 'kind' | 'limit' | 'cursor'> = {}) {
    const where: Prisma.CommunityEntryWhereInput = {
      authorId: userId,
      ...(query.kind ? { kind: query.kind } : {}),
    }
    const limit = Math.max(1, Math.min(query.limit ?? 50, MAX_PAGE_SIZE))
    const cursor = query.cursor ? decodeEntryCursor(query.cursor, 'recent') : undefined
    const rows = await db.communityEntry.findMany({
      where: cursor ? { AND: [where, afterEntryCursor(cursor, 'recent')] } : where,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      select: {
        id: true,
        kind: true,
        curriculumId: true,
        title: true,
        hasCustomTitle: true,
        matchesReference: true,
        likeCount: true,
        commentCount: true,
        isPublished: true,
        body: true,
        meta: true,
        createdAt: true,
        ...ENTRY_PEOPLE_SELECT,
      },
    })
    const hasMore = rows.length > limit
    const pageRows = rows.slice(0, limit)
    const items = pageRows.map((row) => this.toListItem(row, userId))
    const lastRow = pageRows.at(-1)
    return {
      items,
      nextCursor: hasMore && lastRow ? encodeEntryCursor(lastRow, 'recent') : null,
    }
  }

  async createPost(userId: string, input: CommunityPostInput) {
    const title = input.title?.trim() ?? ''
    const body = input.body?.trim() ?? ''
    if (title.length > 120) throw { statusCode: 400, message: 'Title must be 120 characters or fewer' }
    if (body.length > MAX_POST_BODY) throw { statusCode: 400, message: `Post text must be ${MAX_POST_BODY} characters or fewer` }
    const rawMedia = input.media ?? []
    if (rawMedia.length > MAX_POST_MEDIA) throw { statusCode: 400, message: `Attach at most ${MAX_POST_MEDIA} media items` }
    const media: CommunityMedia[] = rawMedia.map((item) => {
      if (item.type === 'image') {
        // Hot-linked for now; uploaded images will arrive through the same slot.
        const url = normalizeImageUrl(item.url)
        if (!url) throw { statusCode: 400, message: 'Use an https link to a .png, .jpg, .gif, .webp or .avif image' }
        return { type: 'image', url }
      }
      const videoId = item.type === 'youtube' ? parseYouTubeVideoId(item.url) : null
      if (!videoId) throw { statusCode: 400, message: 'Use a youtube.com or youtu.be video link' }
      return { type: 'youtube', videoId, url: `https://www.youtube.com/watch?v=${videoId}` }
    })
    if (!body && media.length === 0) throw { statusCode: 400, message: 'Write something or attach media' }
    let link: PostMeta['link']
    if (input.link) {
      if (!LINK_KINDS.has(input.link.kind) || !resolveCommunityLink(input.link.kind as CommunityLinkKind, input.link.id)) {
        throw { statusCode: 400, message: 'The linked curriculum item was not found' }
      }
      link = { kind: input.link.kind as CommunityLinkKind, id: input.link.id }
    }
    const user = await db.user.findUnique({
      where: { id: userId },
      select: { username: true, suspendedAt: true },
    })
    if (!user || user.suspendedAt) throw { statusCode: 403, message: 'Account suspended' }
    // A wall post: written by the caller on another member's public profile. Posting to your own name is an ordinary post.
    // Private members post like anyone else; only their profile page is hidden.
    const targetUsername = input.targetUsername?.trim().toLowerCase()
    let targetUserId: string | null = null
    if (targetUsername && targetUsername !== user.username) {
      const target = await db.user.findUnique({ where: { username: targetUsername }, select: { id: true, isPublic: true, suspendedAt: true } })
      if (!target || !target.isPublic || target.suspendedAt) {
        throw { statusCode: 403, message: 'You can only post on public profiles' }
      }
      targetUserId = target.id
    }

    const meta: PostMeta = { ...(media.length ? { media } : {}), ...(link ? { link } : {}) }
    const entry = await db.communityEntry.create({
      data: {
        kind: 'POST',
        authorId: userId,
        targetUserId,
        title: title || null,
        hasCustomTitle: Boolean(title),
        body: body || null,
        meta: Object.keys(meta).length ? (meta as unknown as Prisma.InputJsonObject) : Prisma.JsonNull,
        isPublished: true,
        showInFeed: !targetUserId,
      },
      select: { id: true },
    })
    return this.getDetail(entry.id, userId)
  }

  async getDetail(entryId: string, viewerId?: string) {
    const row = await db.communityEntry.findUnique({
      where: { id: entryId },
      select: {
        id: true,
        kind: true,
        curriculumId: true,
        title: true,
        hasCustomTitle: true,
        matchesReference: true,
        isHidden: true,
        likeCount: true,
        commentCount: true,
        isPublished: true,
        snapshot: true,
        body: true,
        meta: true,
        createdAt: true,
        author: { select: { id: true, username: true, avatarKey: true, suspendedAt: true } },
        target: { select: { id: true, username: true, avatarKey: true, isPublic: true, suspendedAt: true } },
        likes: { where: { userId: viewerId ?? '' }, select: { userId: true } },
      },
    })
    if (!row) throw { statusCode: 404, message: 'Community entry not found' }
    const isOwner = Boolean(row.author && row.author.id === viewerId)
    const authorHidden = Boolean(row.author?.suspendedAt)
    const targetHidden = row.target ? !row.target.isPublic || Boolean(row.target.suspendedAt) : false
    if (!isOwner && (!row.isPublished || row.isHidden || authorHidden || (targetHidden && row.target?.id !== viewerId))) {
      throw { statusCode: 404, message: 'Community entry not found' }
    }
    return {
      ...this.toListItem(row, viewerId),
      isPublished: row.isPublished,
      snapshot: row.snapshot,
      body: row.body,
    }
  }

  async listComments(entryId: string, viewerId?: string, query: { limit?: number; cursor?: string } = {}) {
    const entry = await db.communityEntry.findUnique({
      where: { id: entryId },
      select: {
        id: true,
        isPublished: true,
        isHidden: true,
        kind: true,
        author: { select: { id: true, suspendedAt: true } },
        target: { select: { id: true, isPublic: true, suspendedAt: true } },
      },
    })
    if (!entry) throw { statusCode: 404, message: 'Community entry not found' }
    const isOwner = Boolean(entry.author && entry.author.id === viewerId)
    const targetHidden = entry.target ? !entry.target.isPublic || Boolean(entry.target.suspendedAt) : false
    const authorHidden = entry.author ? Boolean(entry.author.suspendedAt) : entry.kind !== 'POST'
    if (!isOwner && (!entry.isPublished || entry.isHidden || authorHidden || (targetHidden && entry.target?.id !== viewerId))) {
      throw { statusCode: 404, message: 'Community entry not found' }
    }

    const limit = Math.max(1, Math.min(query.limit ?? 20, MAX_PAGE_SIZE))
    const where: Prisma.CommunityCommentWhereInput = { entryId, isHidden: false, OR: [{ author: ACTIVE_AUTHOR_WHERE }, ...(viewerId ? [{ authorId: viewerId }] : [])] }
    const cursor = query.cursor ? decodeEntryCursor(query.cursor, 'recent') : undefined
    const rows = await db.communityComment.findMany({
      where: cursor ? { AND: [where, afterCommentCursor(cursor)] } : where,
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      take: limit + 1,
      select: {
        id: true,
        body: true,
        createdAt: true,
        author: { select: { id: true, username: true, avatarKey: true } },
      },
    })
    const hasMore = rows.length > limit
    const pageRows = rows.slice(0, limit)
    const items = pageRows.map((row) => this.toCommentItem(row, viewerId))
    const lastRow = pageRows.at(-1)
    return {
      items,
      nextCursor: hasMore && lastRow ? encodeEntryCursor(lastRow, 'recent') : null,
    }
  }

  async createComment(userId: string, entryId: string, input: { body: string }) {
    const body = input.body.trim()
    if (!body || body.length > 4000) throw { statusCode: 400, message: 'Comment must be between 1 and 4000 characters' }
    return db.$transaction(async (tx) => {
      const entry = await tx.communityEntry.findFirst({
        where: { id: entryId, ...PUBLIC_ENTRY_WHERE },
        select: { id: true },
      })
      if (!entry) throw { statusCode: 404, message: 'Community entry not found' }

      const comment = await tx.communityComment.create({
        data: { entryId, authorId: userId, body },
        select: {
          id: true,
          body: true,
          createdAt: true,
          author: { select: { id: true, username: true, avatarKey: true } },
        },
      })
      const updated = await tx.communityEntry.updateMany({
        where: { id: entryId, ...PUBLIC_ENTRY_WHERE },
        data: { commentCount: { increment: 1 } },
      })
      if (updated.count !== 1) throw { statusCode: 404, message: 'Community entry not found' }
      return this.toCommentItem(comment, userId)
    })
  }

  async deleteComment(userId: string, entryId: string, commentId: string) {
    return db.$transaction(async (tx) => {
      const comment = await tx.communityComment.findFirst({
        where: {
          id: commentId,
          entryId,
          OR: [{ authorId: userId }, { entry: { authorId: userId } }, { entry: { targetUserId: userId } }],
        },
        select: { id: true },
      })
      if (!comment) throw { statusCode: 404, message: 'Community comment not found' }
      await tx.communityComment.delete({ where: { id: comment.id } })
      const updated = await tx.communityEntry.updateMany({
        where: { id: entryId, commentCount: { gt: 0 } },
        data: { commentCount: { decrement: 1 } },
      })
      if (updated.count !== 1) throw new Error('Community comment count invariant violated')
      const entry = await tx.communityEntry.findUniqueOrThrow({ where: { id: entryId }, select: { commentCount: true } })
      return { commentCount: entry.commentCount }
    })
  }

  /** Deletes a post. Its author may delete it, and so may the member whose profile it was written on. */
  async deletePost(userId: string, entryId: string) {
    const deleted = await db.communityEntry.deleteMany({
      where: { id: entryId, kind: 'POST', OR: [{ authorId: userId }, { targetUserId: userId }] },
    })
    if (deleted.count !== 1) throw { statusCode: 404, message: 'Community entry not found' }
  }

  async updateOwnedEntry(userId: string, entryId: string, patch: { title?: string | null; isPublished?: boolean }) {
    if (patch.title === undefined && patch.isPublished === undefined) {
      throw { statusCode: 400, message: 'Provide a title or publication status to update' }
    }
    const existing = await db.communityEntry.findFirst({ where: { id: entryId, authorId: userId } })
    if (!existing) throw { statusCode: 404, message: 'Community entry not found' }

    const data: Prisma.CommunityEntryUpdateManyMutationInput = {}
    if (patch.title !== undefined) {
      const title = patch.title?.trim() ?? ''
      if (title.length > 120) throw { statusCode: 400, message: 'Title must be 120 characters or fewer' }
      if (title) {
        data.title = title
        data.hasCustomTitle = true
        // Wall posts belong to the profile they were written on and never join the feed.
        data.showInFeed = !existing.targetUserId
      } else {
        if (!existing.curriculumId || !['CHALLENGE_SOLUTION', 'PROJECT_SOLUTION'].includes(existing.kind)) {
          throw { statusCode: 400, message: 'This entry requires a title' }
        }
        const item = existing.kind === 'CHALLENGE_SOLUTION'
          ? getChallenge(existing.curriculumId)
          : getProject(existing.curriculumId)
        if (!item) throw { statusCode: 404, message: 'Curriculum item not found' }
        data.title = defaultCommunityTitle(item.title, existing.createdAt)
        data.hasCustomTitle = false
        data.showInFeed = false
      }
    }
    if (patch.isPublished !== undefined) data.isPublished = patch.isPublished

    await db.communityEntry.updateMany({ where: { id: entryId, authorId: userId }, data })
    return this.getDetail(entryId, userId)
  }

  async like(userId: string, entryId: string) {
    return db.$transaction(async (tx) => {
      const entry = await tx.communityEntry.findFirst({
        where: { id: entryId, ...PUBLIC_ENTRY_WHERE },
        select: { authorId: true },
      })
      if (!entry) throw { statusCode: 404, message: 'Community entry not found' }
      if (entry.authorId === userId) throw { statusCode: 400, message: 'You cannot like your own entry' }

      const created = await tx.communityLike.createMany({
        data: [{ entryId, userId }],
        skipDuplicates: true,
      })
      if (created.count) {
        const updated = await tx.communityEntry.updateMany({
          where: { id: entryId, ...PUBLIC_ENTRY_WHERE },
          data: { likeCount: { increment: 1 } },
        })
        if (updated.count !== 1) throw { statusCode: 404, message: 'Community entry not found' }
      }
      const current = await tx.communityEntry.findUniqueOrThrow({ where: { id: entryId }, select: { likeCount: true } })
      return { likeCount: current.likeCount, viewerHasLiked: true }
    })
  }

  async unlike(userId: string, entryId: string) {
    return db.$transaction(async (tx) => {
      const deleted = await tx.communityLike.deleteMany({ where: { entryId, userId } })
      if (deleted.count) {
        const updated = await tx.communityEntry.updateMany({
          where: { id: entryId, likeCount: { gt: 0 } },
          data: { likeCount: { decrement: 1 } },
        })
        if (updated.count !== 1) throw new Error('Community like count invariant violated')
      }
      const entry = await tx.communityEntry.findUnique({ where: { id: entryId }, select: { likeCount: true } })
      if (!entry) throw { statusCode: 404, message: 'Community entry not found' }
      return { likeCount: entry.likeCount, viewerHasLiked: false }
    })
  }

  private toListItem(row: {
    id: string
    kind: CommunityEntryKind
    curriculumId: string | null
    title: string | null
    hasCustomTitle: boolean
    matchesReference: boolean
    likeCount: number
    commentCount: number
    createdAt: Date
    activityAt?: Date
    eventCount?: number
    meta?: Prisma.JsonValue | null
    snapshot?: Prisma.JsonValue | null
    author: { id: string; username: string | null; avatarKey: string | null } | null
    target?: { id: string; username: string | null; avatarKey: string | null } | null
    likes?: Array<{ userId: string }>
    isPublished?: boolean
    body?: string | null
  }, viewerId?: string, actors = new Map<string, { username: string; avatarKey: string | null }>()) {
    const postMeta = row.kind === 'POST' ? (row.meta as unknown as PostMeta | null) : null
    const link = postMeta?.link
      ? resolveCommunityLink(postMeta.link.kind, postMeta.link.id)
      : row.curriculumId && (row.kind === 'CHALLENGE_SOLUTION' || row.kind === 'PROJECT_SOLUTION')
        ? resolveCommunityLink(row.kind === 'CHALLENGE_SOLUTION' ? 'challenge' : 'project', row.curriculumId)
        : null
    return {
      id: row.id,
      kind: row.kind,
      curriculumId: row.curriculumId,
      title: titleForEntry(row),
      hasCustomTitle: row.hasCustomTitle,
      matchesReference: row.matchesReference,
      likeCount: row.likeCount,
      commentCount: row.commentCount,
      viewerHasLiked: Boolean(row.likes?.length),
      body: row.body ?? null,
      createdAt: row.createdAt.toISOString(),
      activityAt: (row.activityAt ?? row.createdAt).toISOString(),
      author: row.author
        ? { username: row.author.username, avatarKey: row.author.avatarKey, isOwner: row.author.id === viewerId }
        : null,
      target: row.target
        ? { username: row.target.username, avatarKey: row.target.avatarKey, isOwner: row.target.id === viewerId }
        : null,
      ...(row.snapshot === undefined ? {} : { codePreview: codePreview(row.kind, row.snapshot) }),
      media: postMeta?.media ?? [],
      link,
      activity: row.kind === 'ACTIVITY' && !isAnnouncementMeta(row.meta) ? this.toActivity(row, actors) : null,
      announcement: row.kind === 'ACTIVITY' && isAnnouncementMeta(row.meta) ? row.meta.announcement : null,
      ...(row.isPublished === undefined ? {} : { isPublished: row.isPublished }),
    }
  }

  private toActivity(
    row: { meta?: Prisma.JsonValue | null; eventCount?: number },
    actors: Map<string, { username: string; avatarKey: string | null }>,
  ): { event: ActivityMeta['event']; count: number; actors: Array<{ username: string; avatarKey: string | null }>; subject: CommunityLink } | null {
    const meta = row.meta as unknown as ActivityMeta | null
    const subject = meta ? resolveCommunityLink(meta.subject.kind, meta.subject.id) : null
    if (!meta || !subject) return null
    return {
      event: meta.event,
      count: row.eventCount ?? 0,
      actors: meta.actorIds.flatMap((id) => {
        const actor = actors.get(id)
        return actor ? [actor] : []
      }),
      subject,
    }
  }

  private toCommentItem(row: {
    id: string
    body: string
    createdAt: Date
    author: { id: string; username: string | null; avatarKey: string | null }
  }, viewerId?: string) {
    return {
      id: row.id,
      body: row.body,
      createdAt: row.createdAt.toISOString(),
      author: {
        username: row.author.username,
        avatarKey: row.author.avatarKey,
        isOwner: row.author.id === viewerId,
      },
    }
  }
}
