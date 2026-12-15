import { RichText } from '../../components/code'
import { PROJECT_GUIDES } from './projectGuides'
import { findSymbolLocation } from './projectSymbols'
import type { ProjectWorkspaceController } from './useProjectWorkspaceController'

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
  const { project, milestone, milestoneState, hintMilestoneState, challenge } = controller
  const guide = PROJECT_GUIDES[project.id]
  const paragraphs = guide?.paragraphs ?? (challenge ? [challenge.instruction] : [])
  const requirements = guide?.requirements ?? milestone.requirements
  const allFocusPaths = Array.from(new Set(project.milestones.flatMap((m) => m.focusPaths)))
  const hints = hintMilestoneState.hints.filter((hint) => hint.level < 4)
  const hintLevel = Math.max(0, ...hints.map((hint) => hint.level))
  const solutionFiles = project.application?.previewFiles ?? []
  const completedCount = project.milestones.filter((item) => controller.isMilestoneComplete(item.challengeId)).length

  return (
    <aside className="project-guide" aria-label="Project guide">
      <div className="project-guide__panel">
        <h2 className="project-guide__title">{project.title}</h2>

        <div className="project-guide__prose">
          {paragraphs.map((paragraph, index) => (
            <p key={index} className="problem-instruction">
              <ProjectText
                text={paragraph}
                paths={controller.filePaths}
                files={controller.snapshot.files}
                focusPaths={allFocusPaths}
                onOpen={onOpen}
              />
            </p>
          ))}
        </div>

        {requirements.length > 0 && (
          <ul className="project-requirements">
            {requirements.map((requirement) => (
              <li key={requirement}>
                <ProjectText
                  text={requirement}
                  paths={controller.filePaths}
                  files={controller.snapshot.files}
                  focusPaths={allFocusPaths}
                  onOpen={onOpen}
                />
              </li>
            ))}
          </ul>
        )}

        <details className="project-hints-disclosure">
          <summary>Hints</summary>
          <div className="project-hints-disclosure__body">
            {hints.map((hint) => (
              <div key={hint.level} className={`hint-output-box project-hint is-level-${hint.level}`}>
                <p className="project-hint__label">Hint {hint.level}</p>
                <div className="project-hint__text">
                  <ProjectText
                    text={hint.message}
                    paths={controller.filePaths}
                    files={controller.snapshot.files}
                    focusPaths={allFocusPaths}
                    onOpen={onOpen}
                  />
                </div>
              </div>
            ))}
            {hintMilestoneState.teaching?.key === 'hint.offline' ? (
              <p className="project-feedback is-hint">{hintMilestoneState.teaching.message}</p>
            ) : null}
            {hintLevel < 3 ? (
              <button type="button" className="text-button" onClick={() => void controller.requestHint()}>
                {hintLevel === 0 ? 'Show hint' : 'Next hint'}
              </button>
            ) : null}
          </div>
        </details>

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

        {milestoneState.phase === 'complete' && completedCount === project.milestones.length ? (
          <div className="project-guide__done" role="status">
            <strong>All checks passing.</strong> Feel free to keep experimenting in the preview.
          </div>
        ) : null}
      </div>
    </aside>
  )
}
