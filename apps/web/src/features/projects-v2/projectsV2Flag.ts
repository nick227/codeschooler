const STORAGE_KEY = 'code-trainer:projects-v2'

/** Feature flag for the Projects V2 pilot workspace. */
export function isProjectsV2Enabled(): boolean {
  if (import.meta.env.VITE_PROJECTS_V2 === 'true') return true
  try {
    return globalThis.localStorage?.getItem(STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

export function isProjectsV2Pilot(projectId: string): boolean {
  return projectId === 'js-project-tip-calculator'
}
