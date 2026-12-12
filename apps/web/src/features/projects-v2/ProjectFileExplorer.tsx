import { basename } from '@code-trainer/project-runtime'

interface Props {
  paths: string[]
  activePath: string
  onOpen: (path: string) => void
}

export function ProjectFileExplorer({ paths, activePath, onOpen }: Props) {
  return (
    <nav className="project-file-explorer" aria-label="Project files">
      <div className="project-file-explorer__title">Files</div>
      <ul className="project-file-explorer__list">
        {paths.map((path) => {
          const depth = path.split('/').filter(Boolean).length - 1
          return (
            <li key={path}>
              <button
                type="button"
                className={path === activePath ? 'is-active' : undefined}
                style={{ paddingLeft: `${12 + depth * 12}px` }}
                onClick={() => onOpen(path)}
              >
                <span className="project-file-explorer__kind">{fileKind(path)}</span>
                {basename(path)}
              </button>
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
  return 'JS'
}
