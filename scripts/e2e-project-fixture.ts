/**
 * Prints the learner-safe API projections for one application project as JSON,
 * so stubbed Playwright specs serve the same data the server would.
 * Usage: pnpm exec tsx scripts/e2e-project-fixture.ts <projectId>
 */
import { cumulativeSolutionFiles, getChallengePublic, getProjectPublic, getProjectMilestoneByChallenge } from '@code-trainer/learning-engine'

const projectId = process.argv[2]
if (!projectId) throw new Error('projectId required')
const project = getProjectPublic(projectId)
if (!project) throw new Error(`Unknown project ${projectId}`)
const challenges = Object.fromEntries(project.milestones.map((milestone) => [milestone.challengeId, getChallengePublic(milestone.challengeId)]))
// Worked solution for milestone 1, for driving a real Check in the browser.
const first = getProjectMilestoneByChallenge(project.milestones[0]!.challengeId)
const solutionFiles = first?.project.application?.solutions?.[first.milestone.id] ?? []
// Fully solved tree (every milestone), for driving the finished app in a real browser.
const finalFiles = first ? cumulativeSolutionFiles(first.project, first.project.milestones.length - 1) : []
process.stdout.write(JSON.stringify({ project, challenges, solutionFiles, finalFiles }))
