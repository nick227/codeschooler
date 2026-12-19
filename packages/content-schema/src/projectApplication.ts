import { z } from 'zod'

/** One file in an application project's starter, solution or check tree. */
export const ProjectFileSchema = z.object({
  path: z.string().min(1).max(180).regex(/^\//, 'Project file paths must be absolute within the VFS'),
  content: z.string().max(32_768),
})
export type ProjectFile = z.infer<typeof ProjectFileSchema>

export const ProjectEntrySchema = z.object({
  html: z.string().min(1).default('/index.html'),
  js: z.string().min(1).default('/js/main.js'),
  css: z.array(z.string().min(1)).default(['/styles.css']),
  /** Simulated backend entry (virtual:server) for full-stack projects. Not Node.js. */
  server: z.string().min(1).optional(),
})
export type ProjectEntry = z.infer<typeof ProjectEntrySchema>

export const ProjectRuntimeCapabilitiesSchema = z.object({
  network: z.union([z.literal(false), z.array(z.string())]).default(false),
  storage: z.union([z.literal(false), z.literal('local')]).default(false),
  timers: z.boolean().default(false),
  dom: z.boolean().default(true),
  /** Educational in-browser HTTP API (`virtual:server`), clearly not real Node. */
  virtualApi: z.boolean().default(false),
  /** Libraries the runtime provides as modules, such as React (docs/40). */
  libraries: z.array(z.enum(['react'])).min(1).max(1).optional(),
})
export type ProjectRuntimeCapabilities = z.infer<typeof ProjectRuntimeCapabilitiesSchema>

/**
 * Multi-file application metadata. Authors point `tree` at
 * `content/javascript/projects/trees/<tree>/` which holds:
 *   starter/**                     learner starter files
 *   solutions/<milestone-id>/**    cumulative solution overlay per milestone
 *   checks/**                      authored check harness, served at /__checks__/**
 * The loader fills `files`, `checkFiles` and `solutions` from disk.
 */
export const ProjectTrackSchema = z.enum([
  'frontend',
  'css-design',
  'backend',
  'fullstack',
  'data-design',
  'web-security',
])
export type ProjectTrack = z.infer<typeof ProjectTrackSchema>

export const ProjectApplicationSchema = z.object({
  kind: z.literal('application'),
  track: ProjectTrackSchema.default('frontend'),
  difficulty: z.enum(['beginner', 'easy', 'medium', 'hard']).default('beginner'),
  technologies: z.array(z.string().min(1)).min(1),
  buildSummary: z.string().min(1),
  /** Short sentences describing what the finished application does (catalog + overview). */
  outcomes: z.array(z.string().min(1)).max(6).default([]),
  tree: z.string().min(1).regex(/^[a-z0-9-]+$/),
  entry: ProjectEntrySchema.default({}),
  runtime: ProjectRuntimeCapabilitiesSchema.default({}),
  /** Files opened in tabs for a fresh workspace (defaults to the first milestone's focus paths). */
  defaultOpen: z.array(z.string().min(1)).optional(),
  files: z.array(ProjectFileSchema).max(32).optional(),
  checkFiles: z.array(ProjectFileSchema).max(32).optional(),
  solutions: z.record(z.string(), z.array(ProjectFileSchema)).optional(),
})
export type ProjectApplication = z.infer<typeof ProjectApplicationSchema>

/** Extra Judgment fixtures expressed as overlays on the cumulative solution tree. */
export const ProjectOverlayFixtureSchema = z.object({
  name: z.string().min(1),
  files: z.array(ProjectFileSchema).min(1),
})
export type ProjectOverlayFixture = z.infer<typeof ProjectOverlayFixtureSchema>

export const ProjectMilestoneFixturesSchema = z.object({
  accepted: z.array(ProjectOverlayFixtureSchema).default([]),
  rejected: z.array(ProjectOverlayFixtureSchema).default([]),
})
export type ProjectMilestoneFixtures = z.infer<typeof ProjectMilestoneFixturesSchema>
