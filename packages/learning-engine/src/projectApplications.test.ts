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
      for (const [index, milestone] of project.milestones.entries()) {
        assert.deepEqual(
          projected.milestones[index]!.hints,
          milestone.challenge.hints.filter((hint) => hint.level < 4),
          `${project.id}/${milestone.id}`,
        )
      }
    }
  })

  it('requires project-wide references and a readable solution guide', () => {
    const project = tip()
    delete project.references
    delete project.solutionGuide
    assert.match(validateApplicationProject(project).join('\n'), /at least 2 project references/)
    assert.match(validateApplicationProject(project).join('\n'), /at least 2 solution-guide paragraphs/)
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
