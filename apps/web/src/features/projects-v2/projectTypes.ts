import type { components } from '@code-trainer/sdk'

export type PublicProject = components['schemas']['PublicProject']
export type PublicProjectMilestone = PublicProject['milestones'][number]
export type ModeCatalogItem = components['schemas']['ModeCatalogItem']
