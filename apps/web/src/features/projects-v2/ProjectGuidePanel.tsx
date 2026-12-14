import { useEffect, useRef, useState } from 'react'
import { CodeBlock, RichText } from '../../components/code'
import { WorkspaceTabs } from '../workspace/WorkspaceTabs'
import { PROJECT_CAPSTONES } from './projectCapstones'
import { compactDiffHunks, projectSolutionFiles } from './projectSolution'
import { findSymbolLocation } from './projectSymbols'
import type { ProjectWorkspaceController } from './useProjectWorkspaceController'

export type GuideTab = 'milestone' | 'hints' | 'solution'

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
  const [tab, setTab] = useState<GuideTab>('milestone')
  const { project, milestone, milestoneState, challenge } = controller
  const completedCount = project.milestones.filter((item) => controller.isMilestoneComplete(item.challengeId)).length
  const isFinalMilestone = project.milestones[project.milestones.length - 1]?.id === milestone.id
  const capstone = isFinalMilestone ? PROJECT_CAPSTONES[project.id] : undefined

  return (
    <aside className="project-guide" aria-label="Project guide">
      <h2 className="project-guide__title">{milestone.title}</h2>
      <WorkspaceTabs<GuideTab>
        id="project-guide"
        label="Milestone guide"
        selected={tab}
        onSelect={setTab}
        tabs={[
          { id: 'milestone', label: 'Instructions' },
          { id: 'hints', label: 'Hints' },
          { id: 'solution', label: 'Solution' },
        ]}
      />

      <div className="project-guide__panel" role="tabpanel" id={`project-guide-panel-${tab}`} aria-labelledby={`project-guide-tab-${tab}`}>
        {tab === 'milestone' && (
          <div className="ui-stack">
            {milestone.summary ? (
              <section aria-label="Objective">
                <h3 className="project-guide__heading">Objective</h3>
                <p className="project-guide__objective">{milestone.summary}</p>
              </section>
            ) : null}
            {challenge ? (
              <section aria-label="Your task">
                <h3 className="project-guide__heading">Your task</h3>
                <p className="problem-instruction"><ProjectText text={challenge.instruction} paths={controller.filePaths} files={controller.snapshot.files} focusPaths={milestone.focusPaths} onOpen={onOpen} /></p>
              </section>
            ) : null}
            {milestone.focusPaths.length > 0 && (
              <section aria-label="Files for this milestone">
                <h3 className="project-guide__heading">Files to work on</h3>
                <div className="project-focus-files">
                  {milestone.focusPaths.map((path) => (
                    <button key={path} type="button" className="project-focus-file" disabled={!controller.filePaths.includes(path)} onClick={() => onOpen(path)}>
                      {path}{!controller.filePaths.includes(path) ? ' (unavailable)' : ''}
                    </button>
                  ))}
                </div>
              </section>
            )}
            {milestone.requirements.length > 0 && (
              <section aria-label="Requirements">
                <h3 className="project-guide__heading">Requirements</h3>
                <ul className="project-requirements">
                  {milestone.requirements.map((requirement) => <li key={requirement}><ProjectText text={requirement} paths={controller.filePaths} files={controller.snapshot.files} focusPaths={milestone.focusPaths} onOpen={onOpen} /></li>)}
                </ul>
              </section>
            )}
            {challenge && challenge.checks.length > 0 && (
              <section aria-label="Expected behavior">
                <h3 className="project-guide__heading">Expected behavior</h3>
                <ul className="project-requirements">
                  {challenge.checks.map((check) => <li key={check.label}>{check.label}</li>)}
                </ul>
              </section>
            )}
            {capstone ? (
              <section className="project-capstone" aria-label={capstone.title}>
                <h3 className="project-guide__heading">{capstone.title}</h3>
                <p className="rail-quiet">{capstone.prompt}</p>
                <ul className="project-requirements">
                  {capstone.ideas.map((idea) => <li key={idea}>{idea}</li>)}
                </ul>
              </section>
            ) : null}
            <p className="project-guide__note">
              Your files are kept across milestones. Each check runs your whole project, so later milestones build on the code you already wrote.
            </p>
          </div>
        )}
        {tab === 'hints' && <ProjectHints key={milestone.id} controller={controller} onOpen={onOpen} />}
        {tab === 'solution' && <ProjectSolution key={milestone.id} controller={controller} onOpen={onOpen} onLoad={onLoadSolution ?? (() => {})} />}
      </div>
      {milestoneState.phase === 'complete' && completedCount === project.milestones.length ? (
        <div className="project-guide__done" role="status">
          <strong>Project complete.</strong> Every milestone passes. Keep experimenting in the preview or start another project.
        </div>
      ) : null}
    </aside>
  )
}

function ProjectHints({ controller, onOpen }: { controller: ProjectWorkspaceController; onOpen: (path: string) => void }) {
  const { milestoneState } = controller
  const hints = milestoneState.hints.filter((hint) => hint.level < 4)
  const level = Math.max(0, ...hints.map((hint) => hint.level))
  return (
    <div className="ui-stack">
      <p className="rail-quiet">
        Hints help you build your own implementation. Open Solution to study the complete application.
      </p>
      {hints.map((hint) => (
        <div key={hint.level} className={`hint-output-box project-hint is-level-${hint.level}`}>
          <p className="project-hint__label">Hint {hint.level}</p>
          <div className="project-hint__text"><ProjectText text={hint.message} paths={controller.filePaths} onOpen={onOpen} /></div>
        </div>
      ))}
      {milestoneState.teaching?.key === 'hint.offline' ? <p className="project-feedback is-hint">{milestoneState.teaching.message}</p> : null}
      <div className="hint-actions ui-cluster">
        {level < 3 && (
          <button type="button" className="text-button" onClick={() => void controller.requestHint()}>
            {level === 0 ? 'Show first hint' : 'Next hint'}
          </button>
        )}
      </div>
    </div>
  )
}

function ProjectSolution({ controller, onOpen, onLoad }: {
  controller: ProjectWorkspaceController
  onOpen: (path: string) => void
  onLoad: () => void
}) {
  const solution = controller.milestoneState.hints.find((hint) => hint.level === 4)
  const rawFiles = solution ? projectSolutionFiles(solution.message) : []
  const focusSet = new Set(controller.milestone.focusPaths)
  const files = [...rawFiles].sort((a, b) => Number(focusSet.has(b.path)) - Number(focusSet.has(a.path)))
  const [selectedPath, setSelectedPath] = useState('')
  const [showDiff, setShowDiff] = useState(false)
  const requestedRef = useRef(false)

  useEffect(() => {
    if (solution || requestedRef.current) return
    requestedRef.current = true
    void controller.requestHint(true)
  }, [controller, solution])

  useEffect(() => {
    if (files.length && !files.some((file) => file.path === selectedPath)) setSelectedPath(files[0]!.path)
  }, [files, selectedPath])

  if (!solution) {
    return (
      <div className="ui-stack">
        {controller.milestoneState.teaching?.key === 'hint.offline'
          ? <p className="project-feedback is-hint">{controller.milestoneState.teaching.message}</p>
          : <p className="rail-quiet">Loading worked solution…</p>}
      </div>
    )
  }

  const prose = solution.message.replace(/^Worked solution\n\n/, '').replace(/```[\w+-]+\s+\/?[^\s]+\s*\n[\s\S]*?\n```\s*/g, '').trim()
  const selectedFile = files.find((file) => file.path === selectedPath) ?? files[0]
  const draftFile = selectedFile ? controller.snapshot.files.find((file) => file.path === selectedFile.path) : undefined
  const canCompare = Boolean(selectedFile && draftFile && draftFile.content.trim() !== selectedFile.content.trim())
  const comparison = showDiff && canCompare && selectedFile && draftFile
    ? compactDiffHunks(draftFile.content.trimEnd(), selectedFile.content.trimEnd())
    : null

  return (
    <div className="ui-stack">
      {prose && (
        <div className="project-hint__solution" tabIndex={0} aria-label="Worked solution explanation">
          <ProjectText text={prose} paths={controller.filePaths} files={controller.snapshot.files} focusPaths={controller.milestone.focusPaths} onOpen={onOpen} />
        </div>
      )}
      {selectedFile && (
        <>
          <div className="project-solution-toolbar">
            <label className="project-solution-file-picker">
              <span>Solution file</span>
              <select aria-label="Solution file" value={selectedFile.path} onChange={(event) => setSelectedPath(event.target.value)}>
                {files.map((file) => (
                  <option key={file.path} value={file.path}>
                    {file.path}{focusSet.has(file.path) ? ' (this milestone)' : ''}
                  </option>
                ))}
              </select>
            </label>
            {canCompare && (
              <button type="button" className="text-button" aria-pressed={showDiff} onClick={() => setShowDiff((value) => !value)}>
                {showDiff ? 'Hide comparison' : 'Compare with my draft'}
              </button>
            )}
          </div>
          {comparison ? (
            <div className="project-solution-diff" role="region" aria-label={`Comparison for ${selectedFile.path}`}>
              {comparison.map((hunk, hunkIndex) => (
                <div key={hunkIndex} className="project-solution-diff__hunk">
                  {hunkIndex > 0 ? <div className="project-solution-diff__gap" aria-hidden="true">···</div> : null}
                  {hunk.map((line, index) => (
                    <div key={index} className={`project-solution-diff__line is-${line.kind}`}>
                      <span className="project-solution-diff__ln" aria-hidden="true">{line.kind === 'remove' ? '' : line.lineNumber}</span>
                      <span className="project-solution-diff__sigil" aria-hidden="true">
                        {line.kind === 'add' ? '+' : line.kind === 'remove' ? '-' : ' '}
                      </span>
                      <code>{line.text}</code>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          ) : null}
          <CodeBlock source={selectedFile.content} label={selectedFile.path} language={selectedFile.path.split('.').pop()} />
        </>
      )}
      {files.length > 0 && (
        <>
          <button type="button" className="secondary-button" onClick={() => { controller.loadSolutionFiles(files); onLoad() }}>
            Load solution into editor
          </button>
          <p className="rail-quiet">Replaces project files. You can recover your draft with Restore previous.</p>
        </>
      )}
    </div>
  )
}
