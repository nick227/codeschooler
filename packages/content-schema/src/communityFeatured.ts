import { z } from 'zod'

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'use YYYY-MM-DD')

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
