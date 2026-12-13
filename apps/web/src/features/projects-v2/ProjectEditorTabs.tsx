import { projectTabKeys } from './projectTabKeys'
import { basename } from '@code-trainer/project-runtime'

interface Props {
  openPaths: string[]
  activePath: string
  modifiedPaths: Set<string>
  onSelect: (path: string) => void
  onClose: (path: string) => void
}

export function ProjectEditorTabs({ openPaths, activePath, modifiedPaths, onSelect, onClose }: Props) {
  return (
    <div className="project-editor-tabs" role="tablist" aria-label="Open files">
      {openPaths.map((path) => (
        <div key={path} className={`project-editor-tab${path === activePath ? ' is-active' : ''}`} title={path}>
          <button type="button" role="tab" aria-controls="project-source" tabIndex={path === activePath ? 0 : -1} onKeyDown={projectTabKeys} aria-selected={path === activePath} onClick={() => onSelect(path)}>
            {openPaths.some((other) => other !== path && basename(other) === basename(path)) ? path : basename(path)}
            {modifiedPaths.has(path) ? <span className="project-editor-tab__dot" aria-label="changed from starter" title="Changed from starter; see save status above">●</span> : null}
          </button>
          {openPaths.length > 1 ? (
            <button type="button" className="project-editor-tab__close" aria-label={`Close ${basename(path)}`} onClick={() => { onClose(path); requestAnimationFrame(() => document.querySelector<HTMLButtonElement>('.project-editor-tabs [aria-selected="true"]')?.focus()) }}>
              ×
            </button>
          ) : null}
        </div>
      ))}
    </div>
  )
}
