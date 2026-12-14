import { readFileSync, readdirSync } from 'fs'
import { join } from 'path'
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
  KnowledgeLessonSchema,
  KnowledgeLibrarySchema,
  KnowledgeAssetRegistrySchema,
  type Skill,
  type CurriculumCategory,
  type Track,
  type Section,
  type Project,
  type InterviewProblem,
  type QuizSet,
  type KnowledgeLesson,
  type KnowledgeLibrary,
  type KnowledgeAsset,
} from '@code-trainer/content-schema'
import { CONTENT_ROOT } from './contentPaths'
import { buildLeetCodeSection } from './leetcodeCatalog'
import { prepareApplicationProjectRaw } from './projectApplications'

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
  return listYamlFiles('javascript/projects').map((file) =>
    ProjectSchema.parse(prepareApplicationProjectRaw(readYaml(`javascript/projects/${file}`))),
  )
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

export function loadAllKnowledgeLessons(): KnowledgeLesson[] {
  try {
    return listYamlFiles('knowledge/lessons').map((file) => KnowledgeLessonSchema.parse(readYaml(`knowledge/lessons/${file}`)))
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return []
    throw error
  }
}

/** Subjects and topics: the library's structure and recommended reading order. */
export function loadKnowledgeLibrary(): KnowledgeLibrary {
  try {
    return KnowledgeLibrarySchema.parse(readYaml('knowledge/subjects.yaml'))
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return { subjects: [] }
    throw error
  }
}

/** Registered illustrations, diagrams and charts, with provenance and review status. */
export function loadKnowledgeAssets(): KnowledgeAsset[] {
  try {
    return KnowledgeAssetRegistrySchema.parse(readYaml('knowledge/assets/assets.yaml')).assets
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return []
    throw error
  }
}

/** The bytes of a registered asset file; undefined for any name not in the registry. */
export function readKnowledgeAssetFile(file: string): Buffer | undefined {
  if (!loadKnowledgeAssets().some((asset) => asset.file === file)) return undefined
  return readFileSync(join(CONTENT_ROOT, 'knowledge/assets', file))
}

export function loadAllQuizSets(): QuizSet[] {
  return listYamlFiles('knowledge/javascript').map((file) =>
    QuizSetSchema.parse(readYaml(`knowledge/javascript/${file}`)),
  )
}
