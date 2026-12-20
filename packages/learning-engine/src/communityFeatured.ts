import { readFileSync } from 'fs'
import { load as parseYaml } from 'js-yaml'
import { join } from 'path'
import {
  CommunityAnnouncementsSchema,
  CommunityFeaturedSchema,
  type CommunityAnnouncement,
  type CommunityFeaturedItem,
} from '@code-trainer/content-schema'
import { CONTENT_ROOT } from './contentPaths'
import type { GateFinding } from './gateFindings'
import { getInterviewBlueprint } from './interview/content'
import { getChallengeContext, getKnowledgeLesson, getProject, listTracks, readingMinutes } from './queries'

export type CurriculumLinkKind = 'challenge' | 'project' | 'knowledge' | 'interview'

export interface CurriculumLink {
  kind: CurriculumLinkKind
  id: string
  title: string
  href: string
  /** One short supporting line, e.g. the section, milestone count or reading time. */
  detail: string | null
}

const FEATURED_FILE = 'community/featured.yaml'

/** Title, app route and a short detail for a curriculum item; null when it does not exist. */
export function resolveCurriculumLink(kind: CurriculumLinkKind, id: string): CurriculumLink | null {
  if (kind === 'challenge') {
    const context = getChallengeContext(id)
    const trackId = context && listTracks().find((track) => track.sectionIds.includes(context.section.id))?.id
    if (!context || !trackId) return null
    return { kind, id, title: context.challenge.title, href: `/learn/${trackId}/${context.section.id}/${id}`, detail: context.section.title }
  }
  if (kind === 'project') {
    const project = getProject(id)
    if (!project) return null
    const count = project.milestones.length
    return { kind, id, title: project.title, href: `/projects/v2/${id}`, detail: `${count} ${count === 1 ? 'milestone' : 'milestones'}` }
  }
  if (kind === 'knowledge') {
    const lesson = getKnowledgeLesson(id)
    return lesson ? { kind, id, title: lesson.title, href: `/knowledge/lessons/${id}`, detail: `${readingMinutes(lesson)} min read` } : null
  }
  const blueprint = getInterviewBlueprint(id)
  return blueprint ? { kind, id, title: blueprint.title, href: `/interview/setup/${id}`, detail: 'Mock interview' } : null
}

let cache: CommunityFeaturedItem[] | undefined

/** The parsed featured file; throws on a schema error (the gate reports it first). */
export function loadCommunityFeatured(): CommunityFeaturedItem[] {
  if (!cache) {
    const raw = parseYaml(readFileSync(join(CONTENT_ROOT, FEATURED_FILE), 'utf8'))
    cache = CommunityFeaturedSchema.parse(raw).featured
  }
  return cache
}

export function resetCommunityFeaturedCache() {
  cache = undefined
}

/** Picks that are scheduled for `now` and still resolve, in file order. */
export function activeCommunityFeatured(now = new Date(), items = loadCommunityFeatured()): CurriculumLink[] {
  const today = now.toISOString().slice(0, 10)
  return items
    .filter((item) => (!item.startsAt || item.startsAt <= today) && (!item.endsAt || item.endsAt >= today))
    .flatMap((item) => {
      const link = resolveCurriculumLink(item.kind, item.id)
      return link ? [link] : []
    })
}

/** Structural gate for featured.yaml: it parses, every id resolves, schedules are ordered, no duplicates. */
export function runCommunityFeaturedGate(): GateFinding[] {
  const finding = (requirement: string, action: string, detail?: string): GateFinding => ({
    concern: 'structural',
    severity: 'error',
    file: `content/${FEATURED_FILE}`,
    requirement,
    action,
    ...(detail ? { detail } : {}),
  })
  let items: CommunityFeaturedItem[]
  try {
    resetCommunityFeaturedCache()
    items = loadCommunityFeatured()
  } catch (cause) {
    return [finding('Community featured picks must parse', 'Fix the YAML reported by Zod', cause instanceof Error ? cause.message.slice(0, 1500) : String(cause))]
  }
  const findings: GateFinding[] = []
  const seen = new Set<string>()
  for (const item of items) {
    const key = `${item.kind}:${item.id}`
    if (seen.has(key)) findings.push(finding('Featured picks appear once', 'Remove the duplicate pick', key))
    seen.add(key)
    if (!resolveCurriculumLink(item.kind, item.id)) findings.push(finding('Featured picks must resolve', `Use an existing ${item.kind} id`, key))
    if (item.startsAt && item.endsAt && item.endsAt < item.startsAt) findings.push(finding('A pick must end on or after it starts', 'Fix startsAt or endsAt', key))
  }
  return findings
}

const ANNOUNCEMENTS_FILE = 'community/announcements.yaml'
let announcementCache: CommunityAnnouncement[] | undefined

/** The parsed announcements file; throws on a schema error (the gate reports it first). */
export function loadCommunityAnnouncements(): CommunityAnnouncement[] {
  if (!announcementCache) {
    const raw = parseYaml(readFileSync(join(CONTENT_ROOT, ANNOUNCEMENTS_FILE), 'utf8'))
    announcementCache = CommunityAnnouncementsSchema.parse(raw).announcements
  }
  return announcementCache
}

export function resetCommunityAnnouncementsCache() {
  announcementCache = undefined
}

/** Structural gate for announcements.yaml: it parses and ids are unique. */
export function runCommunityAnnouncementsGate(): GateFinding[] {
  const finding = (requirement: string, action: string, detail?: string): GateFinding => ({
    concern: 'structural',
    severity: 'error',
    file: `content/${ANNOUNCEMENTS_FILE}`,
    requirement,
    action,
    ...(detail ? { detail } : {}),
  })
  let items: CommunityAnnouncement[]
  try {
    resetCommunityAnnouncementsCache()
    items = loadCommunityAnnouncements()
  } catch (cause) {
    return [finding('Community announcements must parse', 'Fix the YAML reported by Zod', cause instanceof Error ? cause.message.slice(0, 1500) : String(cause))]
  }
  const seen = new Set<string>()
  const findings: GateFinding[] = []
  for (const item of items) {
    if (seen.has(item.id)) findings.push(finding('Announcement ids appear once', 'Rename or remove the duplicate', item.id))
    seen.add(item.id)
  }
  return findings
}
