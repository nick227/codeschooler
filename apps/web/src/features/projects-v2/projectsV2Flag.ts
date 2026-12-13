const STORAGE_KEY = 'code-trainer:projects-v2'

/** Feature flag for the Projects V2 workspace. Defaults on; set to '0' to force legacy. */
export function isProjectsV2Enabled(): boolean {
  if (import.meta.env.VITE_PROJECTS_V2 === 'false') return false
  if (import.meta.env.VITE_PROJECTS_V2 === 'true') return true
  try {
    const value = globalThis.localStorage?.getItem(STORAGE_KEY)
    if (value === '0') return false
    if (value === '1') return true
  } catch {
    // Fall through to default-on.
  }
  return true
}

export function isProjectsV2Pilot(projectId: string): boolean {
  return projectId.startsWith('js-project-')
}

export function isApplicationProject(kind?: string): boolean {
  return kind === 'application'
}
