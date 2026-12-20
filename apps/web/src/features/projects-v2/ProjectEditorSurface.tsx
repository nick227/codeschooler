import { useEffect, useRef } from 'react'
import { basicSetup } from 'codemirror'
import { css } from '@codemirror/lang-css'
import { html } from '@codemirror/lang-html'
import { javascript } from '@codemirror/lang-javascript'
import { json } from '@codemirror/lang-json'
import { Diagnostic as CmDiagnostic, lintGutter, setDiagnostics } from '@codemirror/lint'
import { EditorState, type Extension } from '@codemirror/state'
import { EditorView, keymap } from '@codemirror/view'
import type { ModuleSyntaxDiagnostic } from '@code-trainer/project-runtime'

interface Props {
  path: string
  source: string
  /** Bumps when files change outside the editor (reset, restore, rename, sync). */
  externalVersion: number
  diagnostic: ModuleSyntaxDiagnostic | null
  /** Every error in this file, when there can be several (TypeScript). Defaults to `diagnostic`. */
  diagnostics?: ModuleSyntaxDiagnostic[]
  revealTarget?: { path: string; line: number; seq: number } | null
  onChange: (source: string) => void
  onRun: () => void
  onCheck: () => void
  readOnly?: boolean
}

/**
 * One CodeMirror view with an EditorState per file, so each tab keeps its own
 * cursor, scroll position and undo history.
 */
export function ProjectEditorSurface({ path, source, externalVersion, diagnostic, diagnostics, revealTarget, onChange, onRun, onCheck, readOnly = false }: Props) {
  const host = useRef<HTMLDivElement>(null)
  const viewRef = useRef<EditorView>()
  const states = useRef(new Map<string, EditorState>())
  const currentPath = useRef(path)
  const handlers = useRef({ onChange, onRun, onCheck })
  handlers.current = { onChange, onRun, onCheck }

  const extensions = (filePath: string): Extension[] => [
    basicSetup,
    languageSupport(filePath),
    lintGutter(),
    EditorState.readOnly.of(readOnly),
    EditorView.editable.of(!readOnly),
    keymap.of([
      { key: 'Mod-Enter', run: () => { if (!readOnly) handlers.current.onRun(); return true } },
      { key: 'Mod-Shift-Enter', run: () => { if (!readOnly) handlers.current.onCheck(); return true } },
      { key: 'Mod-s', run: () => true, preventDefault: true },
    ]),
    EditorView.updateListener.of((update) => {
      if (update.docChanged && !readOnly && currentPath.current === filePath) handlers.current.onChange(update.state.doc.toString())
    }),
    EditorView.contentAttributes.of({
      'aria-label': `Editor for ${filePath}`,
      'aria-readonly': readOnly ? 'true' : 'false',
    }),
    EditorView.theme({
      '&': { height: '100%', fontSize: '14px', backgroundColor: '#fbfcf9' },
      '.cm-content': { padding: '14px 0', caretColor: '#3157b7', fontFamily: '"IBM Plex Mono", monospace', lineHeight: '1.65' },
      '.cm-line': { padding: '0 16px' },
      '.cm-gutters': { backgroundColor: '#f1f4f0', color: '#879197', border: 'none' },
      '.cm-activeLine, .cm-activeLineGutter': { backgroundColor: '#3157b70d' },
      '&.cm-focused': { outline: 'none' },
      '&.cm-focused .cm-selectionBackground, ::selection': { backgroundColor: '#3157b72e !important' },
      '.cm-lintRange-error': { backgroundImage: 'none', borderBottom: '2px wavy #a8462b' },
    }),
  ]

  const stateFor = (filePath: string, doc: string) => {
    const cached = states.current.get(filePath)
    if (cached && cached.doc.toString() === doc) return cached
    const created = EditorState.create({ doc, extensions: extensions(filePath) })
    states.current.set(filePath, created)
    return created
  }

  useEffect(() => {
    if (!host.current) return
    const view = new EditorView({ parent: host.current, state: stateFor(path, source) })
    viewRef.current = view
    return () => view.destroy()
  }, [])

  // Switch files: stash the outgoing state, restore (or create) the incoming one.
  useEffect(() => {
    const view = viewRef.current
    if (!view || currentPath.current === path) return
    states.current.set(currentPath.current, view.state)
    currentPath.current = path
    view.setState(stateFor(path, source))
  }, [path])

  // External edits (reset/restore/sync) replace the document content.
  useEffect(() => {
    const view = viewRef.current
    if (!view || view.state.doc.toString() === source) return
    view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: source } })
  }, [externalVersion, path])

  useEffect(() => {
    const view = viewRef.current
    if (!view) return
    const length = view.state.doc.length
    const items: CmDiagnostic[] = (diagnostics ?? (diagnostic ? [diagnostic] : [])).map((item) => ({
      from: Math.min(item.offset, length),
      to: Math.min(item.offset + 1, length),
      severity: 'error',
      message: item.message,
    }))
    view.dispatch(setDiagnostics(view.state, items))
  }, [diagnostic, diagnostics, path])

  useEffect(() => {
    const view = viewRef.current
    if (!view || !revealTarget || revealTarget.path !== path) return
    const targetLine = Math.max(1, Math.min(revealTarget.line, view.state.doc.lines))
    const lineInfo = view.state.doc.line(targetLine)
    view.dispatch({
      selection: { anchor: lineInfo.from },
      effects: EditorView.scrollIntoView(lineInfo.from, { y: 'center' }),
    })
    view.focus()
  }, [path, revealTarget])

  return <div ref={host} className="editor-host project-editor-host" />
}

function languageSupport(path: string) {
  if (path.endsWith('.css')) return css()
  if (path.endsWith('.html') || path.endsWith('.htm')) return html()
  if (path.endsWith('.json')) return json()
  if (/\.m?ts$/.test(path)) return javascript({ typescript: true })
  if (path.endsWith('.tsx')) return javascript({ typescript: true, jsx: true })
  if (path.endsWith('.jsx')) return javascript({ jsx: true })
  return javascript()
}
