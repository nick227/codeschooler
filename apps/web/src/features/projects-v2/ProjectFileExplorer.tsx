import { basename } from '@code-trainer/project-runtime'

interface Props {
  paths: string[]
  activePath: string
  onOpen: (path: string) => void
  onCreateFile: () => void
  onCreateFolder: () => void
  onRename: (path: string) => void
  onDelete: (path: string) => void
}

export function ProjectFileExplorer({
  paths,
  activePath,
  onOpen,
  onCreateFile,
  onCreateFolder,
  onRename,
  onDelete,
}: Props) {
  return (
    <nav className="project-file-explorer" aria-label="Project files">
      <div className="project-file-explorer__toolbar">
        <span>Files</span>
        <div>
          <button type="button" title="New file" onClick={onCreateFile}>New</button>
          <button type="button" title="New folder" onClick={onCreateFolder}>Folder</button>
        </div>
      </div>
      <ul className="project-file-explorer__list">
        {paths.map((path) => {
          const depth = path.split('/').filter(Boolean).length - 1
          return (
            <li key={path} className={path === activePath ? 'is-active' : undefined}>
              <button
                type="button"
                className="project-file-explorer__open"
                style={{ paddingLeft: `${10 + depth * 12}px` }}
                onClick={() => onOpen(path)}
              >
                <span className="project-file-explorer__kind">{fileKind(path)}</span>
                {basename(path)}
              </button>
              <div className="project-file-explorer__actions">
                <button type="button" title="Rename" onClick={() => onRename(path)}>Rename</button>
                <button type="button" title="Delete" onClick={() => onDelete(path)}>Delete</button>
              </div>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}

function fileKind(path: string): string {
  if (path.endsWith('.css')) return 'CSS'
  if (path.endsWith('.html')) return 'HTML'
  if (path.endsWith('.json')) return 'JSON'
  return 'JS'
}
