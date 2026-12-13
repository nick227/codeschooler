import { useId } from 'react'

export const FACTUAL_LIMIT = 120

/** A short factual answer: a word, value or short phrase (docs/27 §3.2). */
export function FactualActivity({ value, onChange, onSubmit, disabled, voice }: {
  value: string
  onChange: (text: string) => void
  onSubmit: () => void
  disabled: boolean
  voice?: React.ReactNode
}) {
  const id = useId()
  return (
    <div className="interview-response interview-response--factual">
      <label htmlFor={id}>Your answer</label>
      <input id={id} type="text" value={value} maxLength={FACTUAL_LIMIT} disabled={disabled} autoComplete="off" spellCheck={false}
        placeholder="A word, value or short phrase"
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); onSubmit() } }} />
      {voice ? <div className="interview-response__meta">{voice}</div> : null}
    </div>
  )
}
