import { z } from 'zod'

/** One file in an application project's starter or solution tree. */
export const ProjectFileSchema = z.object({
  path: z.string().min(1).max(180).regex(/^\//, 'Project file paths must be absolute within the VFS'),
  content: z.string().max(32_768),
})
export type ProjectFile = z.infer<typeof ProjectFileSchema>

export const ProjectEntrySchema = z.object({
  html: z.string().min(1).default('/index.html'),
  js: z.string().min(1).default('/js/main.js'),
  css: z.array(z.string().min(1)).default(['/styles.css']),
  /** Optional simulated backend entry for full-stack projects. */
  server: z.string().min(1).optional(),
})
export type ProjectEntry = z.infer<typeof ProjectEntrySchema>

export const ProjectRuntimeCapabilitiesSchema = z.object({
  network: z.union([z.literal(false), z.array(z.string())]).default(false),
  storage: z.union([z.literal(false), z.literal('local')]).default(false),
  timers: z.boolean().default(false),
  dom: z.boolean().default(true),
  /** Educational virtual HTTP API (not real Node). */
  virtualApi: z.boolean().default(false),
})

export const ProjectApplicationSchema = z.object({
  kind: z.literal('application'),
  difficulty: z.enum(['beginner', 'easy', 'medium', 'hard']).default('beginner'),
  technologies: z.array(z.string().min(1)).min(1),
  buildSummary: z.string().min(1),
  /**
   * Inline starter files, or a directory name under
   * `content/javascript/projects/trees/<tree>/` resolved by the loader.
   */
  files: z.array(ProjectFileSchema).max(32).optional(),
  tree: z.string().min(1).regex(/^[a-z0-9-]+$/).optional(),
  entry: ProjectEntrySchema.default({}),
  runtime: ProjectRuntimeCapabilitiesSchema.default({}),
  /** Solution trees keyed by milestone id (optional authoring aid). */
  solutions: z.record(z.string(), z.array(ProjectFileSchema)).optional(),
}).superRefine((value, ctx) => {
  if (!value.files?.length && !value.tree) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'application requires files or tree' })
  }
})
export type ProjectApplication = z.infer<typeof ProjectApplicationSchema>
