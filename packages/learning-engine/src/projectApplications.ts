import { existsSync, readFileSync, readdirSync, statSync } from 'fs'
import { join, relative, sep } from 'path'
import type { Project, ProjectFile, ProjectMilestone } from '@code-trainer/content-schema'
import {
  assertLearnerFiles,
  CHECKS_PREFIX,
  libraryLinkerModules,
  linkProjectModules,
  overlayProjectFiles,
  resolveProjectEvaluationSource,
  VirtualFileSystem,
  type ProjectRuntimeDefinition,
} from '@code-trainer/project-runtime'
import { transpilePreservingLines } from '@code-trainer/language-typescript'
import { CONTENT_ROOT } from './contentPaths'

/**
 * Multi-file application projects (Projects V2).
 *
 * Authoring layout under content/javascript/projects/trees/<tree>/:
 *   starter/**                    learner starter files
 *   solutions/<milestone-id>/**   overlay applied cumulatively per milestone
 *   checks/**                     authored check harness served at /__checks__/**
 *
 * The loader turns the trees into Judgment fixtures so the existing
 * single-buffer fixture suites (browser + QuickJS) verify every milestone:
 *   referenceSolution  = cumulative solution through milestone N, linked
 *   rejectedSolutions += cumulative solution through milestone N-1 (must fail)
 *   + authored overlay fixtures from `fixtures.accepted/rejected`.
 */

/** Rejected fixture synthesized from the prior milestone's accepted tree. */
export const PREVIOUS_MILESTONE_FIXTURE = 'previous milestone tree'

export const PROJECT_TREES_DIR = 'javascript/projects/trees'

interface ProjectTree {
  starter: ProjectFile[]
  checks: ProjectFile[]
  solutions: Record<string, ProjectFile[]>
}

function readDirectoryFiles(root: string, mountAt = '/'): ProjectFile[] {
  if (!existsSync(root)) return []
  const files: ProjectFile[] = []
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir).sort()) {
      const absolute = join(dir, entry)
      if (statSync(absolute).isDirectory()) {
        walk(absolute)
        continue
      }
      if (entry === '.gitkeep' || entry === '.DS_Store') continue
      const rel = relative(root, absolute).split(sep).join('/')
      files.push({ path: `${mountAt}${rel}`, content: readFileSync(absolute, 'utf-8') })
    }
  }
  walk(root)
  return files.sort((left, right) => left.path.localeCompare(right.path))
}

export function readProjectTree(treeName: string, contentRoot = CONTENT_ROOT): ProjectTree {
  const root = join(contentRoot, PROJECT_TREES_DIR, treeName)
  if (!existsSync(root)) throw new Error(`Project tree "${treeName}" not found at content/${PROJECT_TREES_DIR}/${treeName}`)
  const solutionsRoot = join(root, 'solutions')
  const solutions: Record<string, ProjectFile[]> = {}
  if (existsSync(solutionsRoot)) {
    for (const entry of readdirSync(solutionsRoot).sort()) {
      const dir = join(solutionsRoot, entry)
      if (statSync(dir).isDirectory()) solutions[entry] = readDirectoryFiles(dir)
    }
  }
  return {
    starter: readDirectoryFiles(join(root, 'starter')),
    checks: readDirectoryFiles(join(root, 'checks'), CHECKS_PREFIX),
    solutions,
  }
}

type RawRecord = Record<string, unknown>
const isRecord = (value: unknown): value is RawRecord => typeof value === 'object' && value !== null && !Array.isArray(value)

/** Raw-YAML pass for application projects: load trees and inject derived challenge fields before Zod parsing. */
export function prepareApplicationProjectRaw(raw: unknown, contentRoot = CONTENT_ROOT): unknown {
  if (!isRecord(raw) || !isRecord(raw.application) || typeof raw.application.tree !== 'string') return raw
  const application = raw.application as RawRecord
  const tree = readProjectTree(application.tree as string, contentRoot)
  const runtime = isRecord(application.runtime) ? application.runtime : {}
  const entry = isRecord(application.entry) ? application.entry : {}
  const definition: ProjectRuntimeDefinition = {
    projectId: String(raw.id),
    entry: {
      html: String(entry.html ?? '/index.html'),
      js: String(entry.js ?? '/js/main.js'),
      css: Array.isArray(entry.css) ? entry.css.map(String) : ['/styles.css'],
      ...(typeof entry.server === 'string' ? { server: entry.server } : {}),
    },
    capabilities: {
      virtualApi: runtime.virtualApi === true,
      storage: runtime.storage === 'local' ? 'local' : false,
      timers: runtime.timers === true,
      network: false,
      ...(Array.isArray(runtime.libraries) && runtime.libraries.includes('react') ? { libraries: ['react' as const] } : {}),
    },
    checkFiles: tree.checks,
  }
  const milestones = Array.isArray(raw.milestones) ? raw.milestones : []
  const overlays: ProjectFile[][] = []
  const preparedMilestones = milestones.map((milestone, index) => {
    if (!isRecord(milestone) || !isRecord(milestone.challenge)) return milestone
    const id = String(milestone.id)
    const overlay = tree.solutions[id] ?? []
    const previous = overlayProjectFiles(tree.starter, ...overlays)
    overlays.push(overlay)
    const cumulative = overlayProjectFiles(tree.starter, ...overlays)
    const evaluate = typeof milestone.evaluate === 'string' ? milestone.evaluate : definition.entry.js
    const link = (files: ProjectFile[]) => linkOrThrowScript(definition, evaluate, files)
    // TypeScript projects keep the files each fixture was linked from, so
    // fixture runners can type-check them (see SolutionFixture.projectFiles).
    const typescript = isRecord(milestone.challenge) && milestone.challenge.language === 'typescript'
    const withFiles = (name: string, files: ProjectFile[]) => ({ name, source: link(files), ...(typescript ? { projectFiles: [...files, ...tree.checks] } : {}) })
    const fixtures = isRecord(milestone.fixtures) ? milestone.fixtures : {}
    const overlayFixtures = (list: unknown) => (Array.isArray(list) ? list : [])
      .filter(isRecord)
      .map((fixture) => withFiles(String(fixture.name), overlayProjectFiles(cumulative, Array.isArray(fixture.files) ? (fixture.files as ProjectFile[]) : [])))
    const challenge = { ...milestone.challenge }
    const focus = Array.isArray(milestone.focusPaths) ? milestone.focusPaths.map(String) : []
    if (challenge.starterCode === undefined) {
      const firstFocus = tree.starter.find((file) => file.path === focus[0])
      challenge.starterCode = firstFocus?.content ?? ''
    }
    // Projects run the application in the preview; Judgment does not gate on a Run.
    challenge.requiresRun = false
    challenge.authoring = {
      referenceSolution: link(cumulative),
      ...(typescript ? { referenceProjectFiles: [...cumulative, ...tree.checks] } : {}),
      acceptedSolutions: [withFiles('cumulative solution tree', cumulative), ...overlayFixtures(fixtures.accepted)],
      rejectedSolutions: [
        withFiles(index === 0 ? 'starter tree' : PREVIOUS_MILESTONE_FIXTURE, previous),
        ...overlayFixtures(fixtures.rejected),
      ],
    }
    const hints = Array.isArray(challenge.hints) ? [...challenge.hints] : []
    if (!hints.some((hint) => isRecord(hint) && hint.level === 4) && overlay.length > 0) {
      hints.push({ level: 4, message: workedSolutionMessage(String(milestone.solutionNotes ?? ''), overlay) })
    }
    challenge.hints = hints
    return { ...milestone, challenge }
  })
  return {
    ...raw,
    application: { ...application, files: tree.starter, checkFiles: tree.checks, solutions: tree.solutions },
    milestones: preparedMilestones,
  }
}

const FENCE_LANGUAGE: Record<string, string> = { js: 'js', mjs: 'js', cjs: 'js', ts: 'ts', json: 'json', html: 'html', css: 'css' }

/** Notes, then each solution file as a fenced block labelled with its path, so it shows as a code block. */
function workedSolutionMessage(notes: string, overlay: ProjectFile[]): string {
  const parts = ['Worked solution', '']
  if (notes.trim()) parts.push(notes.trim(), '')
  for (const file of overlay) {
    const content = file.content.trimEnd()
    const language = FENCE_LANGUAGE[file.path.split('.').pop() ?? ''] ?? 'text'
    // A file containing a fence cannot be fenced; keep the old plain layout for it.
    parts.push(...(content.includes('```') ? [file.path, '', content, ''] : [`\`\`\`${language} ${file.path}`, content, '```', '']))
  }
  return parts.join('\n').trimEnd()
}

/** TypeScript files compiled for linking, statement for statement on their original lines. */
function compiledForLinking(files: ProjectFile[]): ProjectFile[] {
  return files.map((file) => (/\.(m?ts|tsx)$/.test(file.path) && !file.path.endsWith('.d.ts') ? { ...file, content: transpilePreservingLines(file.content, file.path) } : file))
}

function linkOrThrowScript(definition: ProjectRuntimeDefinition, evaluate: string, files: ProjectFile[]): string {
  try {
    return resolveProjectEvaluationSource(definition, evaluate, compiledForLinking(files)).source
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    return `throw new Error(${JSON.stringify(`Project could not be linked: ${message}`)});`
  }
}

export function projectRuntimeDefinition(project: Project): ProjectRuntimeDefinition | null {
  const application = project.application
  if (!application) return null
  return {
    projectId: project.id,
    entry: application.entry,
    capabilities: {
      virtualApi: application.runtime.virtualApi,
      storage: application.runtime.storage,
      timers: application.runtime.timers,
      network: false,
      ...(application.runtime.libraries ? { libraries: application.runtime.libraries } : {}),
    },
    checkFiles: application.checkFiles ?? [],
  }
}

export function milestoneEvaluatePath(project: Project, milestone: ProjectMilestone): string {
  return milestone.evaluate ?? project.application?.entry.js ?? '/js/main.js'
}

/** Starter plus solution overlays through `milestoneIndex` (inclusive). */
export function cumulativeSolutionFiles(project: Project, milestoneIndex: number): ProjectFile[] {
  const application = project.application
  if (!application) return []
  const overlays = project.milestones.slice(0, milestoneIndex + 1).map((milestone) => application.solutions?.[milestone.id] ?? [])
  return overlayProjectFiles(application.files ?? [], ...overlays)
}

export interface ProjectCumulativeFixture {
  challengeId: string
  name: string
  source: string
  /** TypeScript projects: the files `source` was linked from, for type checking. */
  projectFiles?: ProjectFile[]
}

/**
 * Cumulative regression fixtures: the solution tree after milestone N must
 * still pass every earlier milestone M <= N (persistent files across milestones).
 */
export function listProjectCumulativeFixtures(project: Project): ProjectCumulativeFixture[] {
  const definition = projectRuntimeDefinition(project)
  if (!definition) return []
  const fixtures: ProjectCumulativeFixture[] = []
  project.milestones.forEach((_, finalIndex) => {
    const files = cumulativeSolutionFiles(project, finalIndex)
    project.milestones.slice(0, finalIndex).forEach((milestone) => {
      fixtures.push({
        challengeId: milestone.challenge.id,
        name: `solution through ${project.milestones[finalIndex]!.id} still passes ${milestone.id}`,
        source: linkOrThrowScript(definition, milestoneEvaluatePath(project, milestone), files),
        ...(milestone.challenge.language === 'typescript' ? { projectFiles: [...files, ...definition.checkFiles] } : {}),
      })
    })
  })
  return fixtures
}

const MIN_SOLUTION_NOTES = 40
/** Fewer linked modules means independent functions in separate files, not an application. */
const MIN_LINKED_MODULES = 3

/** Structural + instructional validation for one application project. */
export function validateApplicationProject(project: Project): string[] {
  const application = project.application
  if (!application) return []
  const errors: string[] = []
  const where = `project ${project.id}`
  if (!project.references || project.references.length < 2) {
    errors.push(`${where}: add at least 2 project references`)
  }
  if (!project.solutionFileGuides?.length) {
    errors.push(`${where}: add solutionFileGuides for every final solution file`)
  }
  if (!project.solutionGuide || project.solutionGuide.length !== 1) {
    errors.push(`${where}: solutionGuide must contain exactly one overview paragraph`)
  }
  const definition = projectRuntimeDefinition(project)!
  const starter = application.files ?? []
  const finalSolutionPaths = new Set(
    cumulativeSolutionFiles(project, project.milestones.length - 1).map((file) => file.path),
  )
  const guidedPaths = new Set<string>()
  for (const guide of project.solutionFileGuides ?? []) {
    if (guidedPaths.has(guide.path)) errors.push(`${where}: solutionFileGuides repeats ${guide.path}`)
    guidedPaths.add(guide.path)
    if (!finalSolutionPaths.has(guide.path)) errors.push(`${where}: solutionFileGuides path ${guide.path} is not in the final solution`)
  }
  for (const path of finalSolutionPaths) {
    if (!guidedPaths.has(path)) errors.push(`${where}: final solution file ${path} has no solutionFileGuide`)
  }
  if (starter.length === 0) errors.push(`${where}: tree "${application.tree}" has no starter files`)
  try {
    assertLearnerFiles(starter)
  } catch (error) {
    errors.push(`${where}: starter tree invalid — ${(error as Error).message}`)
  }
  const starterPaths = new Set(starter.map((file) => file.path))
  for (const path of [application.entry.html, application.entry.js, ...application.entry.css]) {
    if (!starterPaths.has(path)) errors.push(`${where}: entry ${path} is missing from the starter tree`)
  }
  if (application.runtime.virtualApi && !application.entry.server) {
    errors.push(`${where}: runtime.virtualApi requires entry.server`)
  }
  if (!application.runtime.virtualApi && application.entry.server) {
    errors.push(`${where}: entry.server requires runtime.virtualApi`)
  }
  if (application.entry.server && !starterPaths.has(application.entry.server)) {
    errors.push(`${where}: server entry ${application.entry.server} is missing from the starter tree`)
  }
  if (application.runtime.network !== false) errors.push(`${where}: network access is disabled for Projects`)
  // Bare specifiers are allowed only for virtual:server and the libraries the application opts into.
  const libraryModules = libraryLinkerModules(application.runtime.libraries)
  for (const file of starter) {
    for (const [, specifier] of file.content.matchAll(/\bfrom\s+['"]([^./][^'"]*)['"]/g)) {
      if (specifier !== 'virtual:server' && !(specifier! in libraryModules)) {
        errors.push(`${where}: ${file.path} imports a bare module specifier (${specifier})`)
      }
    }
  }
  const linkEntries = (files: ProjectFile[], label: string): string[] => {
    const vfs = new VirtualFileSystem(compiledForLinking(files), { unbounded: true })
    try {
      return linkProjectModules(vfs, application.entry.js, {
        builtins: libraryModules,
        virtualApi: application.runtime.virtualApi,
        serverEntry: application.entry.server,
      }).modulePaths
    } catch (error) {
      errors.push(`${where}: ${label} does not link from ${application.entry.js} — ${(error as Error).message}`)
      return []
    }
  }
  const starterModules = linkEntries(starter, 'starter tree')
  if (starterModules.length > 0 && starterModules.length < MIN_LINKED_MODULES) {
    errors.push(`${where}: an application must connect at least ${MIN_LINKED_MODULES} local modules from ${application.entry.js} (found ${starterModules.length})`)
  }

  const knownMilestones = new Set(project.milestones.map((milestone) => milestone.id))
  for (const key of Object.keys(application.solutions ?? {})) {
    if (!knownMilestones.has(key)) errors.push(`${where}: solutions/${key} does not match any milestone id`)
  }
  for (const file of application.checkFiles ?? []) {
    if (!file.path.startsWith(CHECKS_PREFIX)) errors.push(`${where}: check file ${file.path} must live under ${CHECKS_PREFIX}`)
  }
  for (const path of application.defaultOpen ?? []) {
    if (!starterPaths.has(path)) errors.push(`${where}: defaultOpen ${path} is not in the starter tree`)
  }

  project.milestones.forEach((milestone, index) => {
    const label = `${where} milestone ${milestone.id}`
    const overlay = application.solutions?.[milestone.id]
    if (!overlay || overlay.length === 0) errors.push(`${label}: missing solutions/${milestone.id}/ worked solution overlay`)
    const cumulative = cumulativeSolutionFiles(project, index)
    try {
      assertLearnerFiles(cumulative)
    } catch (error) {
      errors.push(`${label}: cumulative solution invalid — ${(error as Error).message}`)
    }
    linkEntries(cumulative, 'cumulative solution')
    const cumulativePaths = new Set(cumulative.map((file) => file.path))
    // The worked solution must change a file the milestone tells the learner to edit.
    const before = new Map((index === 0 ? starter : cumulativeSolutionFiles(project, index - 1)).map((file) => [file.path, file.content]))
    const changed = (overlay ?? []).filter((file) => before.get(file.path) !== file.content).map((file) => file.path)
    if (overlay && overlay.length > 0 && !(milestone.focusPaths ?? []).some((path) => changed.includes(path))) {
      errors.push(`${label}: the worked solution changes ${changed.join(', ') || 'nothing'} but none of focusPaths (${(milestone.focusPaths ?? []).join(', ')})`)
    }
    if (!milestone.evaluate) errors.push(`${label}: evaluate is required for application milestones`)
    else if (milestone.evaluate.startsWith(CHECKS_PREFIX)) {
      if (!(application.checkFiles ?? []).some((file) => file.path === milestone.evaluate)) {
        errors.push(`${label}: evaluate ${milestone.evaluate} is not in checks/`)
      }
    } else if (!cumulativePaths.has(milestone.evaluate)) {
      errors.push(`${label}: evaluate ${milestone.evaluate} is not a project file`)
    }
    if (milestone.evaluate) {
      try {
        resolveProjectEvaluationSource(definition, milestone.evaluate, compiledForLinking(cumulative))
      } catch (error) {
        errors.push(`${label}: checks do not link against the solution — ${(error as Error).message}`)
      }
    }
    if (!milestone.focusPaths || milestone.focusPaths.length === 0) errors.push(`${label}: focusPaths is required`)
    for (const path of milestone.focusPaths ?? []) {
      if (!cumulativePaths.has(path)) errors.push(`${label}: focus path ${path} does not exist in the project`)
    }
    if (!milestone.requirements || milestone.requirements.length === 0) errors.push(`${label}: requirements checklist is required`)
    const levels = new Set(milestone.challenge.hints.map((hint) => hint.level))
    for (const level of [1, 2, 3] as const) {
      if (!levels.has(level)) errors.push(`${label}: hint level ${level} must be authored`)
    }
    if (!levels.has(4)) errors.push(`${label}: worked solution (hint level 4) is missing`)
    if ((milestone.solutionNotes ?? '').trim().length < MIN_SOLUTION_NOTES) {
      errors.push(`${label}: solutionNotes must explain the worked solution (≥ ${MIN_SOLUTION_NOTES} characters)`)
    }
    if (milestone.challenge.checks.length < 2) errors.push(`${label}: at least two checks are required`)
  })
  return errors
}
