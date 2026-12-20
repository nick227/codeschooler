import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react'
import { basicSetup } from 'codemirror'
import { javascript } from '@codemirror/lang-javascript'
import { Diagnostic as CmDiagnostic, lintGutter, setDiagnostics } from '@codemirror/lint'
import { EditorState } from '@codemirror/state'
import { EditorView, keymap } from '@codemirror/view'
import { defaultKeymap, history, historyKeymap, undo } from '@codemirror/commands'
import type { Diagnostic } from '@code-trainer/language-javascript'

function languageName(language: 'javascript' | 'typescript'): string {
  return language === 'typescript' ? 'TypeScript' : 'JavaScript'
}

function toCmDiagnostic(view: EditorView, diagnostic: Diagnostic): CmDiagnostic {
  const lineNum = Math.max(1, Math.min(diagnostic.line, view.state.doc.lines))
  const lineInfo = view.state.doc.line(lineNum)
  const from = Math.max(lineInfo.from, Math.min(lineInfo.from + Math.max(0, diagnostic.column - 1), lineInfo.to))
  const to = Math.min(view.state.doc.length, from < lineInfo.to ? from + 1 : lineInfo.to)
  return { from, to, severity: 'error', message: diagnostic.message }
}

export interface EditorHandle { undo: () => void; focus: () => void; insert: (text: string) => void }

interface Props {
  source: string
  diagnostic?: Diagnostic
  /** Further errors to underline, such as TypeScript type errors. */
  diagnostics?: Diagnostic[]
  language?: 'javascript' | 'typescript'
  /** React challenges (docs/40): highlight JSX. */
  jsx?: boolean
  onChange: (source: string) => void
  onRun: () => void
  onCheck: () => void
  readOnly?: boolean
}

export const EditorSurface = forwardRef<EditorHandle, Props>(function EditorSurface(
  { source, diagnostic, diagnostics, language = 'javascript', jsx = false, onChange, onRun, onCheck, readOnly = false },
  ref,
) {
  const host = useRef<HTMLDivElement>(null)
  const viewRef = useRef<EditorView>()
  const changeRef = useRef(onChange)
  const runRef = useRef(onRun)
  const checkRef = useRef(onCheck)
  const diagnosticRef = useRef(diagnostic)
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
          EditorState.readOnly.of(readOnly),
          EditorView.editable.of(!readOnly),
          history(),
          javascript({ typescript: language === 'typescript', jsx }),
          lintGutter(),
          keymap.of([
            { key: 'Mod-Enter', run: () => { if (!readOnly) runRef.current(); return true } },
            { key: 'Mod-Shift-Enter', run: () => { if (!readOnly) checkRef.current(); return true } },
            ...defaultKeymap,
            ...historyKeymap,
          ]),
          EditorView.updateListener.of((update) => {
            if (update.docChanged && !readOnly) changeRef.current(update.state.doc.toString())
          }),
          EditorView.contentAttributes.of({
            'aria-label': `${languageName(language)} code editor`,
            'aria-description': readOnly ? `Shared ${languageName(language)} solution.` : 'Press Control or Command Enter to run. Add Shift to submit your work.',
            'aria-readonly': readOnly ? 'true' : 'false',
          }),
          EditorView.theme({
            '&': { height: '100%', fontSize: '16px', backgroundColor: '#fbfcf9' },
            '.cm-content': { padding: '24px 0', caretColor: '#3157b7', fontFamily: '"IBM Plex Mono", monospace', lineHeight: '1.75' },
            '.cm-line': { padding: '0 24px' },
            '.cm-gutters': { backgroundColor: '#f1f4f0', color: '#879197', border: 'none' },
            '.cm-activeLine, .cm-activeLineGutter': { backgroundColor: '#3157b70d' },
            '&.cm-focused': { outline: 'none' },
            '&.cm-focused .cm-selectionBackground, ::selection': { backgroundColor: '#3157b72e !important' },
            '.cm-lintRange-error': { backgroundImage: 'none', borderBottom: '2px wavy #a8462b' },
            '.ͼb': { color: '#3157b7' }, '.ͼd': { color: '#116b57' }, '.ͼe': { color: '#a8462b' }, '.ͼm': { color: '#66727c' },
          }),
        ],
      }),
    })
    viewRef.current = view
    return () => view.destroy()
  }, [])

  useEffect(() => {
    diagnosticRef.current = diagnostic
    const view = viewRef.current
    if (!view) return
    const all = [...(diagnostic ? [diagnostic] : []), ...(diagnostics ?? [])]
    const items = view.state.doc.length > 0 ? all.map((entry) => toCmDiagnostic(view, entry)) : []
    view.dispatch(setDiagnostics(view.state, items))
  }, [diagnostic, diagnostics])

  useEffect(() => {
    const view = viewRef.current
    if (!view || view.state.doc.toString() === source) return
    view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: source } })
  }, [source])

  useImperativeHandle(ref, () => ({
    undo: () => { const view = viewRef.current; if (view) undo(view) },
    focus: () => viewRef.current?.focus(),
    insert: (text) => {
      const view = viewRef.current
      if (!view) return
      view.dispatch({ changes: { from: view.state.selection.main.from, to: view.state.selection.main.to, insert: text }, selection: { anchor: view.state.selection.main.from + text.length } })
      view.focus()
    },
  }))

  return <div ref={host} className="editor-host" aria-label={`${languageName(language)} code editor`} />
})
