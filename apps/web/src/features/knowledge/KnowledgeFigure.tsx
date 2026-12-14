import { RichText } from '../../components/code'

type Tone = 'neutral' | 'concept' | 'info' | 'success' | 'redirect' | 'client-error' | 'server-error'

export type KnowledgeFigureData =
  | { kind: 'anatomy'; caption: string; segments: Array<{ text: string; label?: string; note?: string; tone: Tone }> }
  | { kind: 'annotated-code'; caption: string; language: string; lines: Array<{ text: string; note?: string; tone: Tone }> }
  | { kind: 'bands'; caption: string; bands: Array<{ label: string; title: string; description: string; examples: string[]; tone: Tone }> }
  | { kind: 'table'; caption: string; columns: string[]; rows: string[][] }

/** A figure in a topic: a plate on the blueprint grid with a numbered caption. */
export function KnowledgeFigure({ figure, number }: { figure: KnowledgeFigureData; number: number }) {
  return (
    <figure className={`kf kf--${figure.kind}`}>
      <div className="kf__plate">
        {figure.kind === 'anatomy' ? <Anatomy figure={figure} /> : null}
        {figure.kind === 'annotated-code' ? <AnnotatedCode figure={figure} /> : null}
        {figure.kind === 'bands' ? <Bands figure={figure} /> : null}
        {figure.kind === 'table' ? <Table figure={figure} /> : null}
      </div>
      <figcaption className="kf__caption">
        <span className="kf__number">Figure {number}</span>
        <RichText text={figure.caption} code="inline" />
      </figcaption>
    </figure>
  )
}

function Anatomy({ figure }: { figure: Extract<KnowledgeFigureData, { kind: 'anatomy' }> }) {
  return (
    <ol className="kf-anatomy" aria-label="Parts, in order">
      {figure.segments.map((segment, index) => (
        <li key={index} className={`kf-anatomy__part tone-${segment.tone}`}>
          <code className="kf-anatomy__text">{segment.text}</code>
          {segment.label ? <span className="kf-anatomy__label">{segment.label}</span> : null}
          {segment.note ? <span className="kf-anatomy__note">{segment.note}</span> : null}
        </li>
      ))}
    </ol>
  )
}

function AnnotatedCode({ figure }: { figure: Extract<KnowledgeFigureData, { kind: 'annotated-code' }> }) {
  return (
    <div className="kf-annotated" role="group" aria-label={`${figure.language} listing with notes`}>
      {figure.lines.map((line, index) => (
        <div key={index} className={`kf-annotated__row tone-${line.tone}${line.text ? '' : ' is-blank'}`}>
          <code className="kf-annotated__code">{line.text || ' '}</code>
          {line.note ? <span className="kf-annotated__note">{line.note}</span> : null}
        </div>
      ))}
    </div>
  )
}

function Bands({ figure }: { figure: Extract<KnowledgeFigureData, { kind: 'bands' }> }) {
  return (
    <ol className="kf-bands">
      {figure.bands.map((band) => (
        <li key={band.label} className={`kf-bands__band tone-${band.tone}`}>
          <span className="kf-bands__label">{band.label}</span>
          <strong className="kf-bands__title">{band.title}</strong>
          <span className="kf-bands__description">{band.description}</span>
          {band.examples.length ? (
            <span className="kf-bands__examples">
              {band.examples.map((example) => <span key={example} className="kf-bands__example">{example}</span>)}
            </span>
          ) : null}
        </li>
      ))}
    </ol>
  )
}

function Cell({ value }: { value: string }) {
  if (value === 'yes') return <span className="kf-mark kf-mark--yes" aria-label="Yes">✓</span>
  if (value === 'no') return <span className="kf-mark kf-mark--no" aria-label="No">—</span>
  return <RichText text={value} code="inline" />
}

function Table({ figure }: { figure: Extract<KnowledgeFigureData, { kind: 'table' }> }) {
  return (
    <div className="kf-table" tabIndex={0} role="region" aria-label={figure.caption}>
      <table>
        <thead>
          <tr>{figure.columns.map((column) => <th key={column} scope="col">{column}</th>)}</tr>
        </thead>
        <tbody>
          {figure.rows.map((row, rowIndex) => (
            <tr key={rowIndex}>
              {row.map((cell, cellIndex) => cellIndex === 0
                ? <th key={cellIndex} scope="row"><Cell value={cell} /></th>
                : <td key={cellIndex}><Cell value={cell} /></td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
