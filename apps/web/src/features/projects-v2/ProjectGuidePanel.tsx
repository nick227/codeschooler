import { useState } from 'react'
import { RichText } from '../../components/code'
import { HintCard } from '../workspace/HintLadder'
import { SkillsReference } from '../workspace/SkillsReference'
import { WorkspaceTabs } from '../workspace/WorkspaceTabs'
import { PROJECT_GUIDES } from './projectGuides'
import { findSymbolLocation } from './projectSymbols'
import type { ProjectWorkspaceController } from './useProjectWorkspaceController'

type ProjectGuideTab = 'problem' | 'reference' | 'hints' | 'solution'

const PROJECT_GUIDE_TABS: ReadonlyArray<{ id: ProjectGuideTab; label: string }> = [
  { id: 'problem', label: 'Problem' },
  { id: 'reference', label: 'Reference' },
  { id: 'hints', label: 'Hints' },
  { id: 'solution', label: 'Solution' },
]

/** Authored prose through the shared RichText; inline references to VFS files or symbols open them. */
export function ProjectText({ text, paths = [], files = [], focusPaths = [], onOpen }: {
  text: string
  paths?: string[]
  files?: ReadonlyArray<{ path: string; content: string }>
  focusPaths?: readonly string[]
  onOpen?: (path: string, line?: number) => void
}) {
  return (
    <RichText
      text={text}
      renderInline={(label, key) => {
        const path = label.startsWith('/') ? label : `/${label}`
        if (paths.includes(path) && onOpen) {
          return <button key={key} type="button" className="project-inline-file" onClick={() => onOpen(path)} title={`Open ${path}`}><code>{label}</code></button>
        }
        if (onOpen && files.length > 0) {
          const location = findSymbolLocation(files, focusPaths, label)
          if (location) {
            return <button key={key} type="button" className="project-inline-file" onClick={() => onOpen(location.path, location.line)} title={`Jump to ${location.path}:${location.line}`}><code>{label}</code></button>
          }
        }
        return <code key={key}>{label}</code>
      }}
    />
  )
}

export function ProjectGuidePanel({ controller, onOpen, onLoadSolution }: {
  controller: ProjectWorkspaceController
  onOpen: (path: string, line?: number) => void
  onLoadSolution?: () => void
}) {
  const { project, milestone, milestoneState, challenge } = controller
  const [tab, setTab] = useState<ProjectGuideTab>('problem')
  const guide = PROJECT_GUIDES[project.id]
  const paragraphs = guide?.paragraphs ?? (challenge ? [challenge.instruction] : [])
  const requirements = guide?.requirements ?? milestone.requirements
  const allFocusPaths = Array.from(new Set(project.milestones.flatMap((m) => m.focusPaths)))
  const solutionFiles = project.application?.previewFiles ?? []
  const completedCount = project.milestones.filter((item) => controller.isMilestoneComplete(item.challengeId)).length
  const renderProjectText = (text: string) => (
    <ProjectText
      text={text}
      paths={controller.filePaths}
      files={controller.snapshot.files}
      focusPaths={allFocusPaths}
      onOpen={onOpen}
    />
  )
  const openTab = (nextTab: ProjectGuideTab) => {
    if (nextTab === 'hints') controller.markHintsViewed()
    setTab(nextTab)
  }

  return (
    <aside className="project-guide" aria-label="Project guide">
      <h2 className="project-guide__title">{project.title}</h2>
      <WorkspaceTabs id="project-guide" label="Project guide sections" tabs={PROJECT_GUIDE_TABS} selected={tab} onSelect={openTab} />
      <div
        className={`project-guide__panel project-guide__panel--${tab}`}
        role="tabpanel"
        id={`project-guide-panel-${tab}`}
        aria-labelledby={`project-guide-tab-${tab}`}
        tabIndex={0}
      >
        {tab === 'problem' && (
          <>
            <div className="project-guide__prose">
              {paragraphs.map((paragraph, index) => (
                <p key={index} className="problem-instruction">
                  {renderProjectText(paragraph)}
                </p>
              ))}
            </div>

            {requirements.length > 0 && (
              <ul className="project-requirements">
                {requirements.map((requirement) => (
                  <li key={requirement}>
                    {renderProjectText(requirement)}
                  </li>
                ))}
              </ul>
            )}
          </>
        )}

        {tab === 'reference' && (
          project.references.length > 0 ? (
            <div className="project-reference-list">
              <SkillsReference references={project.references} skills={[]} renderText={renderProjectText} headingLevel={3} />
            </div>
          ) : <p className="rail-empty">No references are available for this project yet.</p>
        )}

        {tab === 'hints' && (
          <div className="project-hints">
            {project.milestones.map((item) => (
              <section key={item.id} className="project-hint-group" aria-labelledby={`project-hints-${item.id}`}>
                <h3 id={`project-hints-${item.id}`} className="project-guide__heading">{item.title}</h3>
                {item.hints.length > 0 ? (
                  <ol className="hint-list" aria-label={`${item.title} hints`}>
                    {item.hints.map((hint) => (
                      <HintCard key={hint.level} hint={hint} className="project-hint" renderText={renderProjectText} />
                    ))}
                  </ol>
                ) : <p className="rail-empty">No hints are available for this milestone.</p>}
              </section>
            ))}
          </div>
        )}

        {tab === 'solution' && (
          <div className="project-solution-guide">
            {project.solutionGuide.map((paragraph, index) => (
              <p key={index}>
                {renderProjectText(paragraph)}
              </p>
            ))}
            <p className="project-solution-note">Loading the worked solution replaces the project files. Use Restore previous to return to your saved work.</p>
            {solutionFiles.length > 0 && (
              <div className="project-solution-action">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => {
                    controller.loadSolutionFiles(solutionFiles)
                    onLoadSolution?.()
                  }}
                >
                  Load solution
                </button>
                {controller.hasRecovery ? (
                  <button type="button" className="text-button" onClick={controller.restoreRecovery}>
                    Restore previous
                  </button>
                ) : null}
              </div>
            )}
          </div>
        )}
      </div>

      {milestoneState.phase === 'complete' && completedCount === project.milestones.length ? (
        <div className="project-guide__done" role="status">
          <strong>All checks passing.</strong> Feel free to keep experimenting in the preview.
        </div>
      ) : null}
    </aside>
  )
}
