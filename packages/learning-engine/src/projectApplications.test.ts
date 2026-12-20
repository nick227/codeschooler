import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import type { Project } from '@code-trainer/content-schema'
import { loadAllProjects } from './loader'
import { findingsForCatalog } from './pedagogicalFindings'
import { validateApplicationProject } from './projectApplications'
import { getProjectPublic } from './queries'
import type { ContentCatalog } from './validate'

const projects = loadAllProjects()
const tip = () => structuredClone(projects.find((project) => project.id === 'js-project-tip-calculator')!) as Project

function catalogWith(project: Project): ContentCatalog {
  return { skills: [], categories: [], tracks: [], sections: [], projects: [project], interviewProblems: [], quizSets: [] } as unknown as ContentCatalog
}

describe('application project audit (P17)', () => {
  it('ships application projects that pass every structural rule', () => {
    assert.ok(projects.length >= 10)
    for (const project of projects) {
      assert.ok(project.application, project.id)
      assert.deepEqual(validateApplicationProject(project), [], project.id)
    }
  })

  it('projects references, solution guides, and every guided hint without level-four answers', () => {
    for (const project of projects) {
      const projected = getProjectPublic(project.id)
      assert.ok(projected, project.id)
      assert.deepEqual(projected.references, project.references)
      assert.deepEqual(projected.solutionGuide, project.solutionGuide)
      assert.deepEqual(projected.solutionFileGuides, project.solutionFileGuides ?? [])
      for (const [index, milestone] of project.milestones.entries()) {
        assert.deepEqual(
          projected.milestones[index]!.hints,
          milestone.challenge.hints.filter((hint) => hint.level < 4),
          `${project.id}/${milestone.id}`,
        )
      }
    }
  })

  it('requires project references, one overview, and guides for the final solution files', () => {
    const project = tip()
    delete project.references
    delete project.solutionGuide
    delete project.solutionFileGuides
    assert.match(validateApplicationProject(project).join('\n'), /at least 2 project references/)
    assert.match(validateApplicationProject(project).join('\n'), /solutionFileGuides for every final solution file/)
    assert.match(validateApplicationProject(project).join('\n'), /exactly one overview paragraph/)
  })

  it('rejects multiple overview paragraphs', () => {
    const project = tip()
    project.solutionGuide!.push('A second paragraph does not belong in the overview.')
    assert.match(validateApplicationProject(project).join('\n'), /exactly one overview paragraph/)
  })

  it('projects file summaries for every final solution file', () => {
    for (const project of projects) {
      const projected = getProjectPublic(project.id)!
      const solutionPaths = projected.application!.previewFiles.map((file) => file.path).sort()
      const guidePaths = projected.solutionFileGuides.map((guide) => guide.path).sort()

      assert.deepEqual(guidePaths, solutionPaths, project.id)
      assert.ok(projected.solutionFileGuides.every((guide) => guide.summary.trim().length > 0), project.id)
    }
  })

  it('rejects solution guides that omit a final file', () => {
    const project = tip()
    project.solutionFileGuides = project.solutionFileGuides!.slice(1)
    assert.match(validateApplicationProject(project).join('\n'), /final solution file .* has no solutionFileGuide/)
  })

  it('rejects a milestone whose worked solution never touches its focus files', () => {
    const project = tip()
    const milestone = project.milestones[0]!
    milestone.focusPaths = ['/index.html']
    project.application!.solutions![milestone.id] = project.application!.solutions![milestone.id]!.filter((file) => file.path !== '/index.html')
    assert.match(validateApplicationProject(project).join('\n'), /none of focusPaths \(\/index.html\)/)
  })

  it('rejects an "application" that is one script, not connected modules', () => {
    const project = tip()
    const entry = project.application!.entry.js
    project.application!.files = project.application!.files!.map((file) => (file.path === entry ? { ...file, content: 'export const ready = true;\n' } : file))
    assert.match(validateApplicationProject(project).join('\n'), /at least 3 local modules/)
  })

  it('allows library imports only in applications that opt into the library (docs/40)', () => {
    const board = () => structuredClone(projects.find((project) => project.id === 'js-project-react-task-board')!) as Project
    assert.deepEqual(validateApplicationProject(board()), [])
    const withoutReact = board()
    delete withoutReact.application!.runtime.libraries
    assert.match(validateApplicationProject(withoutReact).join('\n'), /imports a bare module specifier \(react\)/)
    const withLodash = board()
    withLodash.application!.files = withLodash.application!.files!.map((file) => (file.path === '/src/filters.ts' ? { ...file, content: `import { sortBy } from 'lodash'\n${file.content}` } : file))
    assert.match(validateApplicationProject(withLodash).join('\n'), /\/src\/filters.ts imports a bare module specifier \(lodash\)/)
  })

  it('flags single-buffer projects and thin applications in the pedagogical gate', () => {
    const legacy = tip()
    delete (legacy as { application?: unknown }).application
    assert.ok(findingsForCatalog(catalogWith(legacy)).map((finding) => finding.code).includes('legacy_project'))

    const unguarded = tip()
    for (const milestone of unguarded.milestones) delete (milestone as { fixtures?: unknown }).fixtures
    assert.ok(findingsForCatalog(catalogWith(unguarded)).map((finding) => finding.code).includes('no_mistake_fixture'))

    const thin = tip()
    thin.milestones = thin.milestones.slice(0, 2)
    assert.ok(findingsForCatalog(catalogWith(thin)).map((finding) => finding.code).includes('thin_application'))
  })

  it('warns when an instruction does not name the file to edit', () => {
    const project = tip()
    project.milestones[0]!.challenge.instruction = 'Make the calculator work.'
    const finding = findingsForCatalog(catalogWith(project)).find((item) => item.code === 'instruction_without_file')
    assert.equal(finding?.severity, 'warning')
  })
})
