import { useState } from 'react'
import { RichText } from '../../components/code'

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3001'

export type Tone = 'neutral' | 'concept' | 'info' | 'success' | 'redirect' | 'client-error' | 'server-error'

export interface KnowledgeAsset {
  id: string
  src: string
  kind: string
  width: number
  height: number
  alt: string
  caption: string
  attribution?: string
}

export type KnowledgeVisualData =
  | { kind: 'anatomy'; caption?: string; segments: Array<{ text: string; label?: string; note?: string; tone: Tone }> }
  | { kind: 'annotated-code'; caption?: string; language: string; lines: Array<{ text: string; note?: string; tone: Tone }> }
  | { kind: 'bands'; caption?: string; bands: Array<{ label: string; title: string; description: string; examples: string[]; tone: Tone }> }
  | { kind: 'table'; caption?: string; columns: string[]; rows: string[][] }
  | { kind: 'comparison'; caption?: string; items: Array<{ title: string; tone: Tone; summary: string; points: string[] }> }
  | { kind: 'sequence'; caption?: string; participants: Array<{ id: string; label: string }>; steps: Array<{ from: string; to: string; label: string; note?: string; tone: Tone; lost: boolean }> }
  | { kind: 'chart'; caption?: string; summary: string; valueLabel: string; unit: string; bars: Array<{ label: string; value: number; tone: Tone }> }
  | { kind: 'image'; asset: KnowledgeAsset }

export const VISUAL_KINDS = new Set(['anatomy', 'annotated-code', 'bands', 'table', 'comparison', 'sequence', 'chart', 'image'])

/**
 * A figure in a lesson, with a plain caption when the authored one adds something the reading does not. Every visual is drawn from authored data or a
 * registered asset, so it stays exact, accessible and in the lesson's colours.
 */
export function KnowledgeFigure({ figure }: { figure: KnowledgeVisualData }) {
  const caption = figure.kind === 'image' ? figure.asset.caption : figure.caption
  return (
    <figure className={`kf kf--${figure.kind}`}>
      <div className="kf__plate">
        {figure.kind === 'anatomy' ? <Anatomy figure={figure} /> : null}
        {figure.kind === 'annotated-code' ? <AnnotatedCode figure={figure} /> : null}
        {figure.kind === 'bands' ? <Bands figure={figure} /> : null}
        {figure.kind === 'table' ? <Table figure={figure} /> : null}
        {figure.kind === 'comparison' ? <Comparison figure={figure} /> : null}
        {figure.kind === 'sequence' ? <Sequence figure={figure} /> : null}
        {figure.kind === 'chart' ? <Chart figure={figure} /> : null}
        {figure.kind === 'image' ? <AssetImage asset={figure.asset} /> : null}
      </div>
      {caption || (figure.kind === 'image' && figure.asset.attribution) ? (
        <figcaption className="kf__caption">
          {caption ? <span className="kf__text"><RichText text={caption} code="inline" /></span> : null}
          {figure.kind === 'image' && figure.asset.attribution ? <span className="kf__credit">{figure.asset.attribution}</span> : null}
        </figcaption>
      ) : null}
    </figure>
  )
}

export function AssetImage({ asset, eager = false }: { asset: KnowledgeAsset; eager?: boolean }) {
  return (
    <img
      className="kf-image"
      src={`${API_URL}${asset.src}`}
      width={asset.width}
      height={asset.height}
      alt={asset.alt}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
    />
  )
}

function Anatomy({ figure }: { figure: Extract<KnowledgeVisualData, { kind: 'anatomy' }> }) {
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

function AnnotatedCode({ figure }: { figure: Extract<KnowledgeVisualData, { kind: 'annotated-code' }> }) {
  return (
    <div className="kf-annotated" role="group" aria-label={`${figure.language} listing with notes`}>
      {figure.lines.map((line, index) => (
        <div key={index} className={`kf-annotated__row tone-${line.tone}${line.text ? '' : ' is-blank'}`}>
          <code className="kf-annotated__code">{line.text || ' '}</code>
          {line.note ? <span className="kf-annotated__note">{line.note}</span> : null}
        </div>
      ))}
    </div>
  )
}

function Bands({ figure }: { figure: Extract<KnowledgeVisualData, { kind: 'bands' }> }) {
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

function Table({ figure }: { figure: Extract<KnowledgeVisualData, { kind: 'table' }> }) {
  return (
    <div className="kf-table" tabIndex={0} role="region" aria-label={figure.caption ?? figure.columns.join(", ")}>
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

function Comparison({ figure }: { figure: Extract<KnowledgeVisualData, { kind: 'comparison' }> }) {
  return (
    <div className="kf-compare" style={{ ['--columns' as string]: figure.items.length }}>
      {figure.items.map((item) => (
        <section key={item.title} className={`kf-compare__item tone-${item.tone}`} aria-label={item.title}>
          <h4 className="kf-compare__title"><RichText text={item.title} code="inline" /></h4>
          <p className="kf-compare__summary"><RichText text={item.summary} code="inline" /></p>
          <ul className="kf-compare__points">
            {item.points.map((point) => <li key={point}><RichText text={point} code="inline" /></li>)}
          </ul>
        </section>
      ))}
    </div>
  )
}

/**
 * Messages between participants over time. Readers can step through it one
 * message at a time; every step stays in the DOM, so the full sequence is
 * always available to assistive technology and when printed.
 */
function Sequence({ figure }: { figure: Extract<KnowledgeVisualData, { kind: 'sequence' }> }) {
  const [step, setStep] = useState<number | null>(null)
  const columns = figure.participants.length
  const indexOf = (id: string) => figure.participants.findIndex((participant) => participant.id === id)
  const current = step === null ? undefined : figure.steps[step]
  return (
    <div className="kf-seq" style={{ ['--columns' as string]: columns }}>
      <ol className="kf-seq__heads" aria-label="Participants">
        {figure.participants.map((participant) => <li key={participant.id}>{participant.label}</li>)}
      </ol>
      <ol className="kf-seq__steps">
        <span className="kf-seq__lifelines" aria-hidden="true">{figure.participants.map((participant) => <span key={participant.id} />)}</span>
        {figure.steps.map((entry, index) => {
          const from = indexOf(entry.from)
          const to = indexOf(entry.to)
          const start = Math.min(from, to)
          const span = Math.abs(to - from) + 1
          const state = step === null ? '' : index === step ? ' is-current' : index < step ? ' is-past' : ' is-future'
          const sender = figure.participants[from]?.label
          const receiver = figure.participants[to]?.label
          return (
            <li key={index} className={`kf-seq__step tone-${entry.tone}${entry.lost ? ' is-lost' : ''}${state}`}>
              <div
                className={`kf-seq__arrow ${to > from ? 'is-right' : 'is-left'}`}
                style={{ gridColumn: `${start + 1} / span ${span}`, ['--span' as string]: span, ['--start' as string]: start + 1 }}
              >
                <span className="kf-seq__caption">
                  <span className="kf-seq__number" aria-hidden="true">{index + 1}</span>
                  <code className="kf-seq__label">{entry.label}</code>
                </span>
                <span className="kf-seq__line" aria-hidden="true" />
                <span className="sr-only">{`${sender} to ${receiver}${entry.lost ? ', lost on the way' : ''}.`}</span>
              </div>
              {entry.note && step === null ? <p className="kf-seq__note">{entry.note}</p> : null}
            </li>
          )
        })}
      </ol>
      <div className="kf-seq__controls">
        {step === null ? (
          <button type="button" className="kf-seq__button" onClick={() => setStep(0)}>Step through it</button>
        ) : (
          <>
            <button type="button" className="kf-seq__button" disabled={step === 0} onClick={() => setStep(step - 1)}>← Back</button>
            <button type="button" className="kf-seq__button is-primary" disabled={step === figure.steps.length - 1} onClick={() => setStep(step + 1)}>Next →</button>
            <button type="button" className="kf-seq__button is-quiet" onClick={() => setStep(null)}>Show all</button>
            <p className="kf-seq__status" aria-live="polite">
              <strong>Step {step + 1} of {figure.steps.length}.</strong>{' '}
              {current?.note ?? `${figure.participants[indexOf(current!.from)]?.label} sends ${current?.label}.`}
            </p>
          </>
        )}
      </div>
    </div>
  )
}

function Chart({ figure }: { figure: Extract<KnowledgeVisualData, { kind: 'chart' }> }) {
  const max = Math.max(...figure.bars.map((bar) => bar.value), 1)
  return (
    <div className="kf-chart">
      <p className="sr-only">{figure.summary}</p>
      <p className="kf-chart__axis" aria-hidden="true">{figure.valueLabel}</p>
      <ol className="kf-chart__bars" aria-hidden="true">
        {figure.bars.map((bar) => (
          <li key={bar.label} className={`kf-chart__row tone-${bar.tone}`}>
            <span className="kf-chart__label">{bar.label}</span>
            <span className="kf-chart__track"><span className="kf-chart__bar" style={{ width: `${(bar.value / max) * 100}%` }} /></span>
            <span className="kf-chart__value">{bar.value}{figure.unit}</span>
          </li>
        ))}
      </ol>
    </div>
  )
}
