import { useMemo, useState, type FormEvent, type KeyboardEvent } from 'react'

interface Props {
  paths: string[]
  directories: string[]
  activePath: string
  modifiedPaths: Set<string>
  focusPaths: string[]
  starterPaths: Map<string, string>
  onOpen: (path: string) => void
  onCreate: (path: string, kind: 'file' | 'folder') => string | null
  onRename: (from: string, to: string) => string | null
  onDelete: (path: string) => string | null
  onResetFile: (path: string) => void
}

interface TreeNode {
  name: string
  path: string
  kind: 'file' | 'folder'
  children: TreeNode[]
}

type Draft =
  | { mode: 'create'; kind: 'file' | 'folder'; parent: string }
  | { mode: 'rename'; path: string }
  | { mode: 'delete'; path: string }

function buildTree(paths: string[], directories: string[]): TreeNode[] {
  const root: TreeNode = { name: '', path: '', kind: 'folder', children: [] }
  const folders = new Map<string, TreeNode>([['', root]])
  const ensureFolder = (path: string): TreeNode => {
    const existing = folders.get(path)
    if (existing) return existing
    const index = path.lastIndexOf('/')
    const parent = ensureFolder(path.slice(0, index))
    const node: TreeNode = { name: path.slice(index + 1), path, kind: 'folder', children: [] }
    parent.children.push(node)
    folders.set(path, node)
    return node
  }
  for (const dir of directories) ensureFolder(dir)
  for (const path of paths) {
    const index = path.lastIndexOf('/')
    ensureFolder(path.slice(0, index)).children.push({ name: path.slice(index + 1), path, kind: 'file', children: [] })
  }
  const sort = (node: TreeNode) => {
    node.children.sort((a, b) => (a.kind === b.kind ? a.name.localeCompare(b.name) : a.kind === 'folder' ? -1 : 1))
    node.children.forEach(sort)
  }
  sort(root)
  return root.children
}

export function fileKind(path: string): string {
  if (path.endsWith('.css')) return 'CSS'
  if (path.endsWith('.html') || path.endsWith('.htm')) return 'HTML'
  if (path.endsWith('.json')) return 'JSON'
  if (/\.m?js$/.test(path)) return 'JS'
  return 'TXT'
}

export function ProjectFileExplorer(props: Props) {
  const { paths, directories, activePath, modifiedPaths, focusPaths, starterPaths, onOpen, onCreate, onRename, onDelete, onResetFile } = props
  const tree = useMemo(() => buildTree(paths, directories), [paths, directories])
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set())
  const [draft, setDraft] = useState<Draft | null>(null)
  const [value, setValue] = useState('')
  const [error, setError] = useState<string | null>(null)

  const startCreate = (kind: 'file' | 'folder', parent = '') => {
    setDraft({ mode: 'create', kind, parent })
    setValue(kind === 'file' ? `${parent}/` : `${parent}/`)
    setError(null)
  }
  const startRename = (path: string) => {
    setDraft({ mode: 'rename', path })
    setValue(path)
    setError(null)
  }
  const cancel = () => {
    setDraft(null)
    setError(null)
  }
  const submit = (event?: FormEvent) => {
    event?.preventDefault()
    if (!draft || draft.mode === 'delete') return
    const target = value.trim()
    if (!target || target.endsWith('/')) {
      setError('Enter a name, for example /js/utils.js')
      return
    }
    const problem = draft.mode === 'create' ? onCreate(target, draft.kind) : onRename(draft.path, target)
    if (problem) setError(problem)
    else cancel()
  }
  const onInputKey = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') { event.stopPropagation(); cancel() }
  }

  const toggle = (path: string) => {
    setCollapsed((current) => {
      const next = new Set(current)
      if (next.has(path)) next.delete(path)
      else next.add(path)
      return next
    })
  }

  const renderInput = (depth: number, label: string, key: string) => (
    <li key={key} className="project-tree__editor" style={{ paddingLeft: `${8 + depth * 14}px` }}>
      <form onSubmit={submit}>
        <input
          autoFocus
          aria-label={label}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={onInputKey}
          spellCheck={false}
        />
        <div className="project-tree__editor-actions">
          <button type="submit" className="text-button">Save</button>
          <button type="button" className="text-button" onClick={cancel}>Cancel</button>
        </div>
        {error ? <p className="project-tree__error" role="alert">{error}</p> : null}
      </form>
    </li>
  )

  const renderNodes = (nodes: TreeNode[], depth: number): JSX.Element[] => nodes.flatMap((node) => {
    const rows: JSX.Element[] = []
    const isRenaming = draft?.mode === 'rename' && draft.path === node.path
    const isDeleting = draft?.mode === 'delete' && draft.path === node.path
    if (isRenaming) {
      rows.push(renderInput(depth, `Rename ${node.path}`, `${node.path}:rename`))
    } else if (node.kind === 'folder') {
      const open = !collapsed.has(node.path)
      rows.push(
        <li key={node.path} className="project-tree__row is-folder">
          <button
            type="button"
            className="project-tree__open"
            style={{ paddingLeft: `${8 + depth * 14}px` }}
            aria-expanded={open}
            onClick={() => toggle(node.path)}
          >
            <span className="project-tree__caret" aria-hidden="true">{open ? '▾' : '▸'}</span>
            <span className="project-tree__name">{node.name}</span>
          </button>
          <div className="project-tree__actions">
            <button type="button" title={`New file in ${node.path}`} aria-label={`New file in ${node.path}`} onClick={() => startCreate('file', node.path)}>+</button>
            <button type="button" title="Rename folder" aria-label={`Rename ${node.path}`} onClick={() => startRename(node.path)}>Rename</button>
            <button type="button" title="Delete folder" aria-label={`Delete ${node.path}`} onClick={() => setDraft({ mode: 'delete', path: node.path })}>Delete</button>
          </div>
        </li>,
      )
      if (draft?.mode === 'create' && draft.parent === node.path) rows.push(renderInput(depth + 1, 'New path', `${node.path}:create`))
      if (open) rows.push(...renderNodes(node.children, depth + 1))
    } else {
      const focused = focusPaths.includes(node.path)
      rows.push(
        <li key={node.path} className={`project-tree__row${node.path === activePath ? ' is-active' : ''}${focused ? ' is-focused' : ''}`}>
          <button
            type="button"
            className="project-tree__open"
            style={{ paddingLeft: `${8 + depth * 14}px` }}
            title={node.path}
            aria-current={node.path === activePath ? 'true' : undefined}
            onClick={() => onOpen(node.path)}
          >
            <span className="project-tree__name">{node.name}</span>
            {focused ? <span className="sr-only" title="Work on this file for the current milestone">For this milestone</span> : null}
            {modifiedPaths.has(node.path) ? <span className="project-tree__modified" title="Changed from the starter" aria-label="changed from starter">●</span> : null}
          </button>
          <div className="project-tree__actions">
            {starterPaths.has(node.path) && modifiedPaths.has(node.path) ? (
              <button type="button" title="Reset this file to the starter" aria-label={`Reset ${node.path}`} onClick={() => onResetFile(node.path)}>Reset</button>
            ) : null}
            <button type="button" title="Rename file" aria-label={`Rename ${node.path}`} onClick={() => startRename(node.path)}>Rename</button>
            <button type="button" title="Delete file" aria-label={`Delete ${node.path}`} onClick={() => setDraft({ mode: 'delete', path: node.path })}>Delete</button>
          </div>
        </li>,
      )
    }
    if (isDeleting) {
      rows.push(
        <li key={`${node.path}:delete`} className="project-tree__confirm" style={{ paddingLeft: `${8 + depth * 14}px` }} role="alertdialog" aria-label={`Delete ${node.path}?`}>
          <span>Delete {node.kind === 'folder' ? 'folder and its files' : node.name}?</span>
          <div>
            <button
              type="button"
              className="text-button danger-text"
              onClick={() => {
                const problem = onDelete(node.path)
                if (problem) setError(problem)
                setDraft(null)
              }}
            >
              Delete
            </button>
            <button type="button" className="text-button" onClick={cancel}>Cancel</button>
          </div>
        </li>,
      )
    }
    return rows
  })

  return (
    <nav className="project-file-explorer" aria-label="Project files">
      <div className="project-file-explorer__toolbar">
        <span>Files</span>
        <div>
          <button type="button" onClick={() => startCreate('file')}>New file</button>
          <button type="button" onClick={() => startCreate('folder')}>New folder</button>
        </div>
      </div>
      <div className="project-file-focus" aria-label="Files for this milestone">
        <p>For this milestone</p>
        {focusPaths.map((path) => <button key={path} type="button" disabled={!paths.includes(path)} onClick={() => onOpen(path)}>{path}{!paths.includes(path) ? ' (unavailable)' : ''}</button>)}
      </div>
      <ul className="project-tree">
        {draft?.mode === 'create' && draft.parent === '' ? renderInput(0, 'New path', 'root:create') : null}
        {renderNodes(tree, 0)}
      </ul>
      {error && draft === null ? <p className="project-tree__error" role="alert">{error}</p> : null}
    </nav>
  )
}
