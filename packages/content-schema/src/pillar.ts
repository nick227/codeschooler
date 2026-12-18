import { z } from 'zod'
import { ChallengeReferenceSchema, ChallengeSchema } from './challenge'
import { ProjectApplicationSchema, ProjectFileSchema, ProjectMilestoneFixturesSchema } from './projectApplication'

export const DifficultySchema = z.enum(['beginner', 'easy', 'medium', 'hard'])

export const ProgressionRoleSchema = z.enum(['intro', 'standard', 'transfer', 'advanced'])
export type ProgressionRole = z.infer<typeof ProgressionRoleSchema>

export const InterviewTrackSchema = z.enum(['leetcode-patterns', 'explanation', 'system-design'])
export type InterviewTrack = z.infer<typeof InterviewTrackSchema>

export const InterviewProblemSchema = z.object({
  id: z.string().min(1),
  revision: z.number().int().positive(),
  title: z.string().min(1),
  summary: z.string().min(1),
  difficulty: DifficultySchema,
  pattern: z.string().min(1),
  /** Catalog subsection — defaults to leetcode-patterns when omitted. */
  track: InterviewTrackSchema.optional(),
  progression: ProgressionRoleSchema.optional(),
  challenge: ChallengeSchema,
})
export type InterviewProblem = z.infer<typeof InterviewProblemSchema>

export const ProjectMilestoneSchema = z.object({
  id: z.string().min(1),
  revision: z.number().int().positive(),
  title: z.string().min(1),
  summary: z.string().min(1),
  /** Paths the learner should focus for this milestone (Projects V2). */
  focusPaths: z.array(z.string().min(1)).optional(),
  /** Module whose exports the milestone checks call (usually /__checks__/<name>.js). */
  evaluate: z.string().min(1).optional(),
  /** Requirements shown as a checklist in the project workspace. */
  requirements: z.array(z.string().min(1)).max(8).optional(),
  /** Explanation that accompanies the worked solution (hint level 4). */
  solutionNotes: z.string().min(1).optional(),
  fixtures: ProjectMilestoneFixturesSchema.optional(),
  challenge: ChallengeSchema,
})
export type ProjectMilestone = z.infer<typeof ProjectMilestoneSchema>

export const ProjectSolutionFileGuideSchema = z.object({
  path: ProjectFileSchema.shape.path,
  summary: z.string().min(1),
})

export const ProjectSchema = z.object({
  id: z.string().min(1),
  revision: z.number().int().positive(),
  category: z.string().min(1),
  title: z.string().min(1),
  description: z.string().min(1),
  skills: z.array(z.string().min(1)).min(1),
  references: z.array(ChallengeReferenceSchema).min(1).optional(),
  solutionGuide: z.array(z.string().min(1)).min(1).optional(),
  solutionFileGuides: z.array(ProjectSolutionFileGuideSchema).optional(),
  milestones: z.array(ProjectMilestoneSchema).min(1),
  /** When present, Projects V2 treats this as a multi-file application. */
  application: ProjectApplicationSchema.optional(),
})
export type Project = z.infer<typeof ProjectSchema>
