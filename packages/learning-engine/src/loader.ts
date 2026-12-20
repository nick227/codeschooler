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

// Directory policy
//  - REQUIRED directories (tracks, sections, projects, knowledge/javascript) must exist:
//    `listYamlFiles` lets ENOENT propagate so a misplaced/renamed directory fails loudly.
//  - OPTIONAL directories return [] when absent via `listOptionalYamlFiles`. These are intentional:
//      javascript/learn/leetcode  (the LeetCode section is synthesized only when problems exist)
//      javascript/interview       (legacy location; problems migrated to learn/leetcode)
//      knowledge/lessons          (knowledge lessons are additive)
//    Likewise knowledge/subjects.yaml and knowledge/assets/assets.yaml are optional single files.
// Only `*.yaml` is matched (never `.yml`), non-recursively, in sorted order so catalog order is deterministic.
function listYamlFiles(relativeDir: string): string[] {
  return readdirSync(join(CONTENT_ROOT, relativeDir))
    .filter((f) => f.endsWith('.yaml'))
    .sort()
}

function isMissing(error: unknown): boolean {
  return (error as NodeJS.ErrnoException).code === 'ENOENT'
}

/** Intentionally optional directory: absent means empty. Any other error still throws. */
function listOptionalYamlFiles(relativeDir: string): string[] {
  try {
    return listYamlFiles(relativeDir)
  } catch (error) {
    if (isMissing(error)) return []
    throw error
  }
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
  return listOptionalYamlFiles(dir).map((file) => InterviewProblemSchema.parse(readYaml(`${dir}/${file}`)))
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
  return listOptionalYamlFiles(dir).map((file) => InterviewProblemSchema.parse(readYaml(`${dir}/${file}`)))
}

export function loadAllKnowledgeLessons(): KnowledgeLesson[] {
  return listOptionalYamlFiles('knowledge/lessons').map((file) => KnowledgeLessonSchema.parse(readYaml(`knowledge/lessons/${file}`)))
}

/** Subjects and topics: the library's structure and recommended reading order. */
export function loadKnowledgeLibrary(): KnowledgeLibrary {
  try {
    return KnowledgeLibrarySchema.parse(readYaml('knowledge/subjects.yaml'))
  } catch (error) {
    if (isMissing(error)) return { subjects: [] }
    throw error
  }
}

/** Registered illustrations, diagrams and charts, with provenance and review status. */
export function loadKnowledgeAssets(): KnowledgeAsset[] {
  try {
    return KnowledgeAssetRegistrySchema.parse(readYaml('knowledge/assets/assets.yaml')).assets
  } catch (error) {
    if (isMissing(error)) return []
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
