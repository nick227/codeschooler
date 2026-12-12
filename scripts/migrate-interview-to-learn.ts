/**
 * Learn consolidation migration:
 * - 14 foundational Interview problems → existing Learn section YAML
 * - remaining Interview problems → content/javascript/learn/leetcode/
 * - insert leetcode-challenges into the fundamentals track after algorithms
 *
 * Usage: pnpm exec tsx scripts/migrate-interview-to-learn.ts [--dry-run]
 */
import { mkdirSync, readdirSync, readFileSync, renameSync, unlinkSync, writeFileSync, existsSync } from 'fs'
import { join } from 'path'
import { dump, load as parseYaml } from 'js-yaml'
import {
  FOUNDATIONAL_MIGRATIONS,
  insertLeetCodeSectionId,
  stampChallengeMeta,
  LEETCODE_SECTION_ID,
} from '../packages/learning-engine/src/leetcodeCatalog'
import type { InterviewProblem, Section } from '../packages/content-schema/src/index'

const ROOT = join(__dirname, '..')
const INTERVIEW_DIR = join(ROOT, 'content/javascript/interview')
const LEETCODE_DIR = join(ROOT, 'content/javascript/learn/leetcode')
const SECTIONS_DIR = join(ROOT, 'content/javascript/learn/sections')
const TRACK_PATH = join(ROOT, 'content/javascript/learn/tracks/javascript-fundamentals.yaml')

const dryRun = process.argv.includes('--dry-run')

function readProblem(file: string): InterviewProblem {
  return parseYaml(readFileSync(join(INTERVIEW_DIR, file), 'utf8')) as InterviewProblem
}

function writeSection(section: Section) {
  const path = join(SECTIONS_DIR, `${section.id}.yaml`)
  const yaml = dump(section, {
    lineWidth: 100,
    noRefs: true,
    quotingType: '"',
    forceQuotes: false,
  })
  if (dryRun) {
    console.log(`[dry-run] would write ${path} (${section.lessons.length} lessons)`)
    return
  }
  writeFileSync(path, yaml)
}

function migrateFoundational() {
  const bySection = new Map<string, typeof FOUNDATIONAL_MIGRATIONS>()
  for (const entry of FOUNDATIONAL_MIGRATIONS) {
    const list = bySection.get(entry.sectionId) ?? []
    list.push(entry)
    bySection.set(entry.sectionId, list)
  }

  for (const [sectionId, entries] of bySection) {
    const sectionPath = join(SECTIONS_DIR, `${sectionId}.yaml`)
    const section = parseYaml(readFileSync(sectionPath, 'utf8')) as Section
    for (const entry of entries) {
      const problem = readProblem(entry.file)
      const challenge = stampChallengeMeta(problem.challenge, {
        pattern: problem.pattern,
        difficulty: problem.difficulty,
        progression: problem.progression,
      })
      if (section.lessons.some((lesson) => lesson.id === entry.lessonId || lesson.challenges.some((c) => c.id === challenge.id))) {
        console.log(`skip existing ${challenge.id} in ${sectionId}`)
        continue
      }
      section.lessons.push({
        id: entry.lessonId,
        revision: 1,
        title: entry.lessonTitle,
        summary: entry.lessonSummary,
        challenges: [challenge],
      })
      console.log(`+ ${challenge.id} → ${sectionId}/${entry.lessonId}`)
      if (!dryRun) unlinkSync(join(INTERVIEW_DIR, entry.file))
    }
    writeSection(section)
  }
}

function migrateLeetCode() {
  mkdirSync(LEETCODE_DIR, { recursive: true })
  const foundationalFiles = new Set(FOUNDATIONAL_MIGRATIONS.map((entry) => entry.file))
  const files = readdirSync(INTERVIEW_DIR).filter((file) => file.endsWith('.yaml') && !foundationalFiles.has(file))
  for (const file of files) {
    const from = join(INTERVIEW_DIR, file)
    const to = join(LEETCODE_DIR, file)
    if (existsSync(to)) {
      console.log(`skip existing leetcode/${file}`)
      if (!dryRun) unlinkSync(from)
      continue
    }
    console.log(`→ leetcode/${file}`)
    if (!dryRun) renameSync(from, to)
  }
}

function updateTrack() {
  const track = parseYaml(readFileSync(TRACK_PATH, 'utf8')) as {
    id: string
    revision: number
    title: string
    description: string
    language: string
    sectionIds: string[]
  }
  track.sectionIds = insertLeetCodeSectionId(track.sectionIds)
  if (!track.sectionIds.includes(LEETCODE_SECTION_ID)) {
    throw new Error('failed to insert leetcode section id')
  }
  const yaml = dump(track, { lineWidth: 100, noRefs: true })
  if (dryRun) {
    console.log('[dry-run] track sectionIds:', track.sectionIds.join(', '))
    return
  }
  writeFileSync(TRACK_PATH, yaml)
  console.log(`track: inserted ${LEETCODE_SECTION_ID} after algorithms-and-problem-solving`)
}

migrateFoundational()
migrateLeetCode()
updateTrack()
console.log(dryRun ? 'Dry run complete.' : 'Migration complete.')
