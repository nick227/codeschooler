import { useId } from 'react'

export const RESPONSE_LIMIT = 4000

/** Short written (or, from I10, spoken then edited) technical response. */
export function ResponseActivity({ value, onChange, disabled, label = 'Your answer', voice }: {
  value: string
  onChange: (text: string) => void
  disabled: boolean
  label?: string
  voice?: React.ReactNode
}) {
  const id = useId()
  const words = value.trim() ? value.trim().split(/\s+/).length : 0
  return (
    <div className="interview-response">
      <label htmlFor={id}>{label}</label>
      <textarea id={id} value={value} maxLength={RESPONSE_LIMIT} rows={5} disabled={disabled} onChange={(event) => onChange(event.target.value)} placeholder="Two to four sentences is plenty." />
      <div className="interview-response__meta">
        {voice}
        <span>{words} word{words === 1 ? '' : 's'}</span>
      </div>
    </div>
  )
}
