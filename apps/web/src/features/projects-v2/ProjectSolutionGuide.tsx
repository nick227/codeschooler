import { useState, type ReactNode } from 'react'
import { CodeBlock } from '../../components/code'

interface SolutionFile {
  path: string
  content: string
}

interface SolutionFileGuide {
  path: string
  summary: string
}

type CopyState = { path: string; status: 'copied' | 'error' }

function languageForPath(path: string): string | undefined {
  const extension = path.split('.').pop()?.toLowerCase()
  if (extension === 'js' || extension === 'mjs' || extension === 'cjs') return 'javascript'
  if (extension === 'ts' || extension === 'mts' || extension === 'tsx') return 'typescript'
  if (extension === 'html' || extension === 'css' || extension === 'json') return extension
  return undefined
}

export function ProjectSolutionGuide({
  paragraphs,
  files,
  fileGuides,
  renderText,
  onOpen,
  onLoadSolution,
  onRestorePrevious,
  hasRecovery,
}: {
  paragraphs: readonly string[]
  files: readonly SolutionFile[]
  fileGuides: readonly SolutionFileGuide[]
  renderText: (text: string) => ReactNode
  onOpen: (path: string) => void
  onLoadSolution: () => void
  onRestorePrevious: () => void
  hasRecovery: boolean
}) {
  const [copyState, setCopyState] = useState<CopyState | null>(null)

  const copyFile = async (file: SolutionFile) => {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard access is unavailable')
      await navigator.clipboard.writeText(file.content)
      setCopyState({ path: file.path, status: 'copied' })
    } catch {
      setCopyState({ path: file.path, status: 'error' })
    }
  }

  if (fileGuides.length === 0) {
    return (
      <div className="project-solution-guide">
        {paragraphs.map((paragraph, index) => (
          <p key={index}>{renderText(paragraph)}</p>
        ))}
        <p className="project-solution-note">Loading the worked solution replaces the project files. Use Restore previous to return to your saved work.</p>
        {files.length > 0 && (
          <div className="project-solution-action">
            <button type="button" className="secondary-button" onClick={onLoadSolution}>Load solution</button>
            {hasRecovery && (
              <button type="button" className="text-button" onClick={onRestorePrevious}>Restore previous</button>
            )}
          </div>
        )}
      </div>
    )
  }

  const guidedFiles = fileGuides.flatMap((guide) => {
    const file = files.find((item) => item.path === guide.path)
    return file ? [{ file, guide }] : []
  })

  return (
    <div className="project-solution-guide">
      <section className="project-solution-overview">
        {paragraphs.map((paragraph, index) => (
          <p key={index}>{renderText(paragraph)}</p>
        ))}
      </section>

      {guidedFiles.length > 0 ? (
        <ol className="project-solution-files" aria-label="Solution steps">
          {guidedFiles.map(({ file, guide }) => {
            const state = copyState?.path === file.path ? copyState : null
            return (
              <li key={file.path} className="project-solution-file">
                <p className="project-solution-file__summary">{guide.summary}</p>
                <details>
                  <summary>View proposed code for <code>{file.path}</code></summary>
                  <div className="project-solution-file__body">
                    <button type="button" className="text-button project-solution-copy" onClick={() => void copyFile(file)}>
                      Copy code
                    </button>
                    <button type="button" className="text-button project-solution-open" onClick={() => onOpen(file.path)} aria-label={`Open ${file.path} in editor`}>
                      Open file
                    </button>
                    {state && (
                      <p className="project-solution-copy-status" role={state.status === 'error' ? 'alert' : 'status'}>
                        {state.status === 'copied'
                          ? `Copied ${file.path}.`
                          : `Could not copy ${file.path}. Select the code below and copy it manually.`}
                      </p>
                    )}
                    <CodeBlock source={file.content} language={languageForPath(file.path)} label={file.path} />
                  </div>
                </details>
              </li>
            )
          })}
        </ol>
      ) : <p role="status">Complete solution files are not available for this project yet.</p>}

    </div>
  )
}
