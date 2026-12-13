import { basename } from '@code-trainer/project-runtime'
import { fileKind } from './ProjectFileExplorer'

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
          <button type="button" role="tab" aria-selected={path === activePath} onClick={() => onSelect(path)}>
            <span className={`project-tree__kind is-${fileKind(path).toLowerCase()}`}>{fileKind(path)}</span>
            {basename(path)}
            {modifiedPaths.has(path) ? <span className="project-editor-tab__dot" aria-label="modified">●</span> : null}
          </button>
          {openPaths.length > 1 ? (
            <button type="button" className="project-editor-tab__close" aria-label={`Close ${basename(path)}`} onClick={() => onClose(path)}>
              ×
            </button>
          ) : null}
        </div>
      ))}
    </div>
  )
}
