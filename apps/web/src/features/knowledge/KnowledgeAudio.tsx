import type { KeyboardEvent } from 'react'
import { RichText } from '../../components/code'
import type { NarrationSegment } from '../interview/speech/narration'
import type { useKnowledgeNarration } from './useKnowledgeNarration'

type Narration = ReturnType<typeof useKnowledgeNarration>
export interface ReadingSentence extends NarrationSegment { index: number }

export function KnowledgeAudioButton({ narration }: { narration: Narration }) {
  if (!narration.available) return null
  const { player, state } = narration
  const playing = state.status === 'playing'
  const label = playing ? 'Pause lesson audio' : state.status === 'paused' || state.status === 'error'
    ? 'Resume lesson audio' : state.status === 'ended' ? 'Replay lesson audio' : 'Play lesson audio'
  return (
    <button type="button" className="kl-audio-button" aria-label={label}
      title={label} onClick={playing ? player.pause : player.play}>
      <svg viewBox="0 0 20 20" width="20" height="20" fill="currentColor" aria-hidden="true">
        {playing ? <><rect x="5" y="4" width="3" height="12" rx="0.5" /><rect x="12" y="4" width="3" height="12" rx="0.5" /></>
          : <path d="M6 3.5 16 10 6 16.5Z" />}
      </svg>
    </button>
  )
}

export function NarratedParagraph({ sentences, narration }: { sentences: readonly ReadingSentence[]; narration: Narration }) {
  const { player, state, available } = narration
  const canSeek = available && state.status !== 'idle'
  return (
    <p>
      {sentences.map((sentence) => {
        const active = canSeek && state.status !== 'ended' && state.index === sentence.index
        return (
          <span key={sentence.id} className={`kl-sentence${canSeek ? ' is-seekable' : ''}${active ? ' is-current' : ''}`}
            {...(canSeek ? {
              role: 'button', tabIndex: 0, 'aria-current': active ? true : undefined,
              title: 'Read from this sentence',
              onClick: () => {
                if (window.getSelection()?.isCollapsed === false) return
                player.seek(sentence.index)
              },
              onKeyDown: (event: KeyboardEvent<HTMLSpanElement>) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault()
                  player.seek(sentence.index)
                }
              },
            } : {})}
            data-narration-index={sentence.index}>
            <RichText text={sentence.text} code="inline" />
          </span>
        )
      })}
    </p>
  )
}
