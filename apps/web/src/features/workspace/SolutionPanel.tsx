import { CodeBlock, RichText } from '../../components/code'
import { parseHintSegments } from '../../utils/hintFormatting'

/** Authored solution content, rendered by the same primitives as problem and hints. */
export function SolutionPanel({ message, pending, error, onRetry, onLoad }: {
  message?: string
  pending?: boolean
  error?: string
  onRetry: () => void
  onLoad?: (source: string) => void
}) {
  const segments = message ? parseHintSegments(4, message) : []
  const source = segments.filter((segment) => segment.kind === 'code').map((segment) => segment.code).join('\n\n')
  return <div className="solution-panel ui-stack">
    <p className="rail-quiet">Study the implementation, then experiment with it at your own pace.</p>
    {segments.map((segment, index) => segment.kind === 'code'
      ? <CodeBlock key={index} source={segment.code} language={segment.language ?? 'javascript'} />
      : <div key={index}><RichText text={segment.text} /></div>)}
    {!message && <p role="status">{error ?? (pending ? 'Loading solution…' : 'Preparing the worked solution…')}</p>}
    {!message && !pending && <button type="button" className="text-button" onClick={onRetry}>Load solution</button>}
    {source && onLoad && <button type="button" className="secondary-button" onClick={() => onLoad(source)}>Load solution into editor</button>}
    {source && onLoad && <p className="rail-quiet">Loading replaces the code in your editor.</p>}
  </div>
}
