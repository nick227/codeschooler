import { basename } from '@code-trainer/project-runtime'

interface Props {
  openPaths: string[]
  activePath: string
  onSelect: (path: string) => void
  onClose: (path: string) => void
}

export function ProjectEditorTabs({ openPaths, activePath, onSelect, onClose }: Props) {
  return (
    <div className="project-editor-tabs" role="tablist" aria-label="Open files">
      {openPaths.map((path) => (
        <div key={path} className={`project-editor-tab${path === activePath ? ' is-active' : ''}`}>
          <button type="button" role="tab" aria-selected={path === activePath} onClick={() => onSelect(path)}>
            {basename(path)}
          </button>
          {openPaths.length > 1 ? (
            <button
              type="button"
              className="project-editor-tab__close"
              aria-label={`Close ${basename(path)}`}
              onClick={() => onClose(path)}
            >
              ×
            </button>
          ) : null}
        </div>
      ))}
    </div>
  )
}
