import { sfx } from '../../audio'
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { NarrationPlayer, type NarrationSegment } from '../interview/speech/narration'
import { speechProviders } from '../interview/speech/providers'
import { loadVoiceSettings } from '../interview/speech/voiceSettings'

/** Knowledge never reads automatically and never uses speech input. */
export function useKnowledgeNarration(segments: readonly NarrationSegment[], lessonId?: string, revision?: number) {
  const { output } = speechProviders()
  const player = useMemo(() => new NarrationPlayer(output, segments, (segment) => {
    const { voiceId, rate } = loadVoiceSettings()
    return { voiceId, rate, ...(lessonId !== undefined && revision !== undefined ? { source: { lessonId, revision, segmentId: segment.id } } : {}) }
  }), [output, segments, lessonId, revision])
  const state = useSyncExternalStore(player.subscribe, player.getSnapshot, player.getSnapshot)
  const [supported, setSupported] = useState(false)

  useEffect(() => {
    let current = true
    void output.capability().then((result) => {
      if (current) setSupported(result.available)
    }, () => {
      if (current) setSupported(false)
    })
    return () => { current = false }
  }, [output])
  useEffect(() => () => player.stop(), [player])
  useEffect(() => {
    if (state.status === 'playing') return sfx.suppress()
    return undefined
  }, [state.status])

  return { player, state, available: supported && segments.length > 0 }
}
