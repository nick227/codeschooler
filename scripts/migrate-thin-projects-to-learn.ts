/**
 * P16: retire the three thin legacy projects into Learn.
 *
 * - Unique challenges move into new lessons of the owning Learn section, with
 *   their ids, revisions, hints and checks unchanged.
 * - Near-copies of existing Learn challenges are not duplicated; their ids are
 *   aliased in packages/learning-engine/src/legacyLocations.ts.
 *
 * Usage: pnpm exec tsx scripts/migrate-thin-projects-to-learn.ts [--dry-run]
 */
import { appendFileSync, existsSync, readFileSync, unlinkSync } from 'fs'
import { join } from 'path'
import { dump, load as parseYaml } from 'js-yaml'
import { LEGACY_CHALLENGE_ALIASES } from '../packages/learning-engine/src/legacyLocations'
import type { Challenge, Project, Section } from '../packages/content-schema/src/index'

const ROOT = join(__dirname, '..')
const PROJECTS = join(ROOT, 'content/javascript/projects')
const SECTIONS = join(ROOT, 'content/javascript/learn/sections')
const dryRun = process.argv.includes('--dry-run')

interface Move {
  project: string
  sectionId: string
  lessonId: string
  lessonTitle: string
  lessonSummary: string
  challengeIds: string[]
}

const MOVES: Move[] = [
  {
    project: 'status-panel.yaml',
    sectionId: 'dom-and-browser',
    lessonId: 'status-panel',
    lessonTitle: 'Status Panel',
    lessonSummary: 'Render a status element from a function, then update it from a click.',
    challengeIds: ['js-project-status-show-001', 'js-project-status-update-002'],
  },
  {
    project: 'test-harness.yaml',
    sectionId: 'testing-fundamentals',
    lessonId: 'test-runner',
    lessonTitle: 'Test Runner',
    lessonSummary: 'Run a list of named test functions and tally passes and failures.',
    challengeIds: ['js-project-test-runner-003'],
  },
  {
    project: 'data-cache.yaml',
    sectionId: 'performance-and-complexity',
    lessonId: 'ttl-cache',
    lessonTitle: 'Expiring Cache',
    lessonSummary: 'Cache values for a time-to-live window with an injectable clock.',
    challengeIds: ['js-project-cache-ttl-004'],
  },
]

const projectChallenges = new Map<string, Challenge[]>()
function challengesOf(file: string): Challenge[] {
  if (!projectChallenges.has(file)) {
    const project = parseYaml(readFileSync(join(PROJECTS, file), 'utf8')) as Project
    projectChallenges.set(file, project.milestones.map((milestone) => milestone.challenge))
  }
  return projectChallenges.get(file)!
}

// Every challenge of the three projects must be either moved or aliased.
for (const file of new Set(MOVES.map((move) => move.project))) {
  if (!existsSync(join(PROJECTS, file))) {
    console.log(`skip ${file}: already migrated`)
    continue
  }
  for (const challenge of challengesOf(file)) {
    const moved = MOVES.some((move) => move.challengeIds.includes(challenge.id))
    if (!moved && !LEGACY_CHALLENGE_ALIASES[challenge.id]) throw new Error(`${challenge.id} is neither moved nor aliased`)
  }
}

for (const move of MOVES) {
  if (!existsSync(join(PROJECTS, move.project))) continue
  const sectionPath = join(SECTIONS, `${move.sectionId}.yaml`)
  const section = parseYaml(readFileSync(sectionPath, 'utf8')) as Section
  if (section.lessons.some((lesson) => lesson.id === move.lessonId)) {
    console.log(`skip ${move.lessonId}: lesson exists in ${move.sectionId}`)
    continue
  }
  const challenges = move.challengeIds.map((id) => {
    const challenge = challengesOf(move.project).find((item) => item.id === id)
    if (!challenge) throw new Error(`${id} not found in ${move.project}`)
    return challenge
  })
  const lesson = { id: move.lessonId, revision: 1, title: move.lessonTitle, summary: move.lessonSummary, challenges }
  const block = dump([lesson], { lineWidth: 100, noRefs: true, quotingType: '"' })
    .split('\n')
    .map((line) => (line ? `  ${line}` : line))
    .join('\n')
  console.log(`+ ${move.challengeIds.join(', ')} → ${move.sectionId}/${move.lessonId}`)
  if (!dryRun) appendFileSync(sectionPath, `\n${block}`)
}

for (const file of new Set(MOVES.map((move) => move.project))) {
  if (!existsSync(join(PROJECTS, file))) continue
  console.log(`- content/javascript/projects/${file}`)
  if (!dryRun) unlinkSync(join(PROJECTS, file))
}
console.log(dryRun ? 'Dry run complete.' : 'Migration complete.')
