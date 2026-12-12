import { useEffect, useRef } from 'react'
import { basicSetup } from 'codemirror'
import { css } from '@codemirror/lang-css'
import { html } from '@codemirror/lang-html'
import { javascript } from '@codemirror/lang-javascript'
import { json } from '@codemirror/lang-json'
import { Diagnostic as CmDiagnostic, lintGutter, setDiagnostics } from '@codemirror/lint'
import { Compartment, EditorState } from '@codemirror/state'
import { EditorView, keymap } from '@codemirror/view'
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands'
import type { Diagnostic } from '@code-trainer/language-javascript'

interface Props {
  path: string
  source: string
  diagnostic?: Diagnostic
  onChange: (source: string) => void
  onRun: () => void
  onCheck: () => void
}

export function ProjectEditorSurface({ path, source, diagnostic, onChange, onRun, onCheck }: Props) {
  const host = useRef<HTMLDivElement>(null)
  const viewRef = useRef<EditorView>()
  const language = useRef(new Compartment())
  const changeRef = useRef(onChange)
  const runRef = useRef(onRun)
  const checkRef = useRef(onCheck)
  changeRef.current = onChange
  runRef.current = onRun
  checkRef.current = onCheck

  useEffect(() => {
    if (!host.current) return
    const view = new EditorView({
      parent: host.current,
      state: EditorState.create({
        doc: source,
        extensions: [
          basicSetup,
          history(),
          language.current.of(languageSupport(path)),
          lintGutter(),
          keymap.of([
            { key: 'Mod-Enter', run: () => { runRef.current(); return true } },
            { key: 'Mod-Shift-Enter', run: () => { checkRef.current(); return true } },
            ...defaultKeymap,
            ...historyKeymap,
          ]),
          EditorView.updateListener.of((update) => {
            if (update.docChanged) changeRef.current(update.state.doc.toString())
          }),
          EditorView.contentAttributes.of({ 'aria-label': `Editor for ${path}` }),
          EditorView.theme({
            '&': { height: '100%', fontSize: '15px', backgroundColor: '#fbfcf9' },
            '.cm-content': { padding: '18px 0', caretColor: '#3157b7', fontFamily: '"IBM Plex Mono", monospace', lineHeight: '1.7' },
            '.cm-line': { padding: '0 18px' },
            '.cm-gutters': { backgroundColor: '#f1f4f0', color: '#879197', border: 'none', paddingTop: '18px' },
            '.cm-activeLine, .cm-activeLineGutter': { backgroundColor: '#3157b70d' },
            '&.cm-focused': { outline: 'none' },
            '&.cm-focused .cm-selectionBackground, ::selection': { backgroundColor: '#3157b72e !important' },
            '.cm-lintRange-error': { backgroundImage: 'none', borderBottom: '2px wavy #a8462b' },
          }),
        ],
      }),
    })
    viewRef.current = view
    return () => view.destroy()
  }, [])

  useEffect(() => {
    const view = viewRef.current
    if (!view) return
    view.dispatch({ effects: language.current.reconfigure(languageSupport(path)) })
  }, [path])

  useEffect(() => {
    const view = viewRef.current
    if (!view) return
    const items: CmDiagnostic[] = diagnostic ? [{
      from: Math.max(0, Math.min(diagnostic.column - 1, view.state.doc.length)),
      to: Math.max(1, Math.min(diagnostic.column, view.state.doc.length || 1)),
      severity: 'error',
      message: diagnostic.message,
    }] : []
    view.dispatch(setDiagnostics(view.state, items))
  }, [diagnostic])

  useEffect(() => {
    const view = viewRef.current
    if (!view || view.state.doc.toString() === source) return
    view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: source } })
  }, [source, path])

  return <div ref={host} className="editor-host" aria-label={`Editor for ${path}`} />
}

function languageSupport(path: string) {
  if (path.endsWith('.css')) return css()
  if (path.endsWith('.html') || path.endsWith('.htm')) return html()
  if (path.endsWith('.json')) return json()
  return javascript()
}
