import type { SpeechHandle, SpeechOutput, SpeechOutcome, SpeechOptions } from './types'

/** Stable, authored-text positions rather than fabricated audio timestamps. */
export interface NarrationSegment { id: string; text: string }
export interface NarrationState {
  status: 'idle' | 'playing' | 'paused' | 'ended' | 'error'
  index: number
}

/** Provider-independent sequential playback. Seeking and pausing restart the
 * selected segment; a hosted audio adapter can use the same segment contract. */
export class NarrationPlayer {
  private state: NarrationState = { status: 'idle', index: 0 }
  private listeners = new Set<() => void>()
  private generation = 0
  private handle?: SpeechHandle

  constructor(
    private readonly output: SpeechOutput,
    readonly segments: readonly NarrationSegment[],
    private readonly options: (segment: NarrationSegment) => SpeechOptions = () => ({}),
  ) {}

  getSnapshot = () => this.state
  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => { this.listeners.delete(listener) }
  }

  private update(state: NarrationState) {
    this.state = state
    this.listeners.forEach((listener) => listener())
  }

  private cancelCurrent() {
    this.generation++
    const handle = this.handle
    this.handle = undefined
    handle?.cancel()
  }

  play = () => {
    if (!this.segments.length || this.state.status === 'playing') return
    this.start(this.state.status === 'ended' ? 0 : this.state.index)
  }

  pause = () => {
    if (this.state.status !== 'playing') return
    this.cancelCurrent()
    this.update({ status: 'paused', index: this.state.index })
  }

  seek = (index: number) => {
    if (!Number.isInteger(index) || index < 0 || index >= this.segments.length) return
    if (this.state.status === 'playing') this.start(index)
    else {
      this.cancelCurrent()
      this.update({ status: 'paused', index })
    }
  }

  stop = () => {
    this.cancelCurrent()
    this.update({ status: 'idle', index: 0 })
  }

  private start(index: number) {
    this.cancelCurrent()
    const generation = this.generation
    const segment = this.segments[index]
    if (!segment) return
    this.update({ status: 'playing', index })
    try {
      const handle = this.output.speak(segment.text, this.options(segment))
      this.handle = handle
      const outcome = handle.outcome ?? handle.done.then((): SpeechOutcome => 'completed')
      void outcome.then((result) => {
        if (generation !== this.generation) return
        this.handle = undefined
        if (result !== 'completed') {
          this.update({ status: result === 'failed' ? 'error' : 'paused', index })
        } else if (index + 1 < this.segments.length) {
          this.start(index + 1)
        } else {
          this.update({ status: 'ended', index })
        }
      }, () => {
        if (generation === this.generation) {
          this.handle = undefined
          this.update({ status: 'error', index })
        }
      })
    } catch {
      if (generation === this.generation) this.update({ status: 'error', index })
    }
  }
}
