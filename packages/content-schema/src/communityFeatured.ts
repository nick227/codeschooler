import { z } from 'zod'

// YAML reads an unquoted 2026-12-20 as a Date; accept that and normalise to the YYYY-MM-DD string.
const isoDate = z.preprocess(
  (value) => (value instanceof Date ? value.toISOString().slice(0, 10) : value),
  z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'use YYYY-MM-DD'),
)

/** One editorial pick for the Community left rail; `id` is a challenge, project, Knowledge lesson or interview blueprint id. */
export const CommunityFeaturedItemSchema = z.object({
  kind: z.enum(['challenge', 'project', 'knowledge', 'interview']),
  id: z.string().min(1),
  /** First day the pick shows (UTC); omit to show at once. */
  startsAt: isoDate.optional(),
  /** Last day the pick shows (UTC, inclusive); omit to keep it. */
  endsAt: isoDate.optional(),
}).strict()

/** content/community/featured.yaml: ordered picks, shown top to bottom. */
export const CommunityFeaturedSchema = z.object({
  featured: z.array(CommunityFeaturedItemSchema).max(24),
}).strict()

export type CommunityFeaturedItem = z.infer<typeof CommunityFeaturedItemSchema>
export type CommunityFeatured = z.infer<typeof CommunityFeaturedSchema>

/** One official note in the Community river; synced into the river on server start. */
export const CommunityAnnouncementSchema = z.object({
  /** Stable id; changing it posts a new announcement. */
  id: z.string().regex(/^[a-z0-9-]+$/, 'use lowercase letters, digits and hyphens'),
  /** River ordering date (UTC). */
  publishedAt: isoDate,
  title: z.string().min(1).max(80),
  body: z.string().min(1).max(280),
  /** App route the card links to, e.g. /knowledge. */
  href: z.string().regex(/^\/[^\s]*$/, 'use an app route starting with /').optional(),
  /** Link text; defaults to Open. */
  linkLabel: z.string().min(1).max(24).optional(),
}).strict()

/** content/community/announcements.yaml */
export const CommunityAnnouncementsSchema = z.object({
  announcements: z.array(CommunityAnnouncementSchema).max(50),
}).strict()

export type CommunityAnnouncement = z.infer<typeof CommunityAnnouncementSchema>
