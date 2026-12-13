import { readFileSync, readdirSync, statSync } from 'fs'
import { join, relative, sep } from 'path'
import { load as parseYaml } from 'js-yaml'
import { z } from 'zod'
import {
  SkillSchema,
  CategoriesDocumentSchema,
  TrackSchema,
  SectionSchema,
  ProjectSchema,
  InterviewProblemSchema,
  QuizSetSchema,
  type Skill,
  type CurriculumCategory,
  type Track,
  type Section,
  type Project,
  type InterviewProblem,
  type QuizSet,
} from '@code-trainer/content-schema'
import { CONTENT_ROOT } from './contentPaths'
import { buildLeetCodeSection } from './leetcodeCatalog'

// Curriculum ships as versioned YAML in this repo for V1 (docs/03's content
// portability note: the schema is designed so the same objects can later
// come from a database or CMS without changing callers of this module).
// Runtime loaders only read paths listed in contentPaths.RUNTIME_CONTENT_GLOBS.

function readYaml(relativePath: string): unknown {
  const raw = readFileSync(join(CONTENT_ROOT, relativePath), 'utf-8')
  return parseYaml(raw)
}

function listYamlFiles(relativeDir: string): string[] {
  return readdirSync(join(CONTENT_ROOT, relativeDir)).filter((f) => f.endsWith('.yaml'))
}

export function loadSkills(): Skill[] {
  const doc = readYaml('skills.yaml') as { skills: unknown[] }
  return z.array(SkillSchema).parse(doc.skills)
}

export function loadCategories(): CurriculumCategory[] {
  return CategoriesDocumentSchema.parse(readYaml('categories.yaml')).categories
}

export function loadAllTracks(): Track[] {
  return listYamlFiles('javascript/learn/tracks').map((file) =>
    TrackSchema.parse(readYaml(`javascript/learn/tracks/${file}`)),
  )
}

export function loadAllLeetCodeProblems(): InterviewProblem[] {
  const dir = 'javascript/learn/leetcode'
  try {
    return listYamlFiles(dir).map((file) => InterviewProblemSchema.parse(readYaml(`${dir}/${file}`)))
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return []
    throw error
  }
}

export function loadAllSections(): Section[] {
  const sections = listYamlFiles('javascript/learn/sections').map((file) =>
    SectionSchema.parse(readYaml(`javascript/learn/sections/${file}`)),
  )
  const leetcodeProblems = loadAllLeetCodeProblems()
  if (leetcodeProblems.length === 0) return sections
  return [...sections, buildLeetCodeSection(leetcodeProblems)]
}

export function loadAllProjects(): Project[] {
  return listYamlFiles('javascript/projects').map((file) => {
    const project = ProjectSchema.parse(readYaml(`javascript/projects/${file}`))
    return resolveProjectApplicationTree(project)
  })
}

/** Expand `application.tree` into concrete `application.files` from disk. */
export function resolveProjectApplicationTree(project: Project): Project {
  const application = project.application
  if (!application?.tree) return project
  if (application.files?.length) return project
  const files = readProjectTreeFiles(application.tree)
  return {
    ...project,
    application: { ...application, files },
  }
}

function readProjectTreeFiles(treeName: string): Array<{ path: string; content: string }> {
  const root = join(CONTENT_ROOT, 'javascript/projects/trees', treeName)
  const files: Array<{ path: string; content: string }> = []

  const walk = (dir: string) => {
    for (const entry of readdirSync(dir)) {
      const absolute = join(dir, entry)
      const stats = statSync(absolute)
      if (stats.isDirectory()) {
        walk(absolute)
        continue
      }
      if (entry === '.gitkeep') continue
      const rel = relative(root, absolute).split(sep).join('/')
      files.push({ path: `/${rel}`, content: readFileSync(absolute, 'utf-8') })
    }
  }

  walk(root)
  if (files.length === 0) {
    throw new Error(`Project tree "${treeName}" has no files under javascript/projects/trees/${treeName}`)
  }
  return files.sort((left, right) => left.path.localeCompare(right.path))
}

export function loadAllInterviewProblems(): InterviewProblem[] {
  const dir = 'javascript/interview'
  try {
    return listYamlFiles(dir).map((file) => InterviewProblemSchema.parse(readYaml(`${dir}/${file}`)))
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return []
    throw error
  }
}

export function loadAllQuizSets(): QuizSet[] {
  return listYamlFiles('knowledge/javascript').map((file) =>
    QuizSetSchema.parse(readYaml(`knowledge/javascript/${file}`)),
  )
}
