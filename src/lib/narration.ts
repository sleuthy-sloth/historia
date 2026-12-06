/**
 * Lesson narration — reads a reading chunk's beats aloud, one at a time,
 * with on-device speech synthesis (no audio files, no network).
 *
 * The narrator is deliberately small and injectable: the speech synthesis
 * object and the utterance constructor are constructor arguments, so tests
 * can drive it with a mock instead of a browser.
 *
 * Behaviour:
 * - `play` starts at the first beat and advances automatically until the
 *   last beat finishes (`onDone`) or an utterance errors (`onError`).
 * - `pause` cancels the in-flight utterance and remembers the beat, so
 *   `resume` re-speaks the current beat from its start. Pause is
 *   implemented as cancel-and-remember rather than synth.pause()/resume(),
 *   because those are flaky across browsers; restarting a beat is also
 *   nicer to listen to than resuming mid-sentence.
 * - `stop` cancels everything and resets to the start.
 * - A safety timer advances a beat if the browser never fires `onend`
 *   (some browsers don't, for some voices). The timer is estimated from
 *   the beat's word count at the narrator's speaking rate.
 * - Voice selection matches src/lib/speech.ts: the first voice whose
 *   language shares the lesson language's two-letter prefix, else the
 *   browser default.
 */

export type NarratorState = 'idle' | 'playing' | 'paused'

export interface NarratorCallbacks {
  /** Called with the 0-based index of the beat that just started speaking. */
  onBeatStart?: (index: number) => void
  /** Called when the last beat finishes. */
  onDone?: () => void
  /** Called if an utterance errors; narration stops. */
  onError?: () => void
}

/** Minimal surface of SpeechSynthesis the narrator needs (injectable for tests). */
export interface NarratorSynth {
  speak(utterance: SpeechSynthesisUtterance): void
  cancel(): void
  getVoices(): SpeechSynthesisVoice[]
}

/** Constructor for utterances (injectable for tests). */
export interface UtteranceCtor {
  new (text: string): SpeechSynthesisUtterance
}

const RATE = 0.85
/** Milliseconds per word at RATE, plus a buffer — used for the safety timer. */
const MS_PER_WORD = 500
const BEAT_TIMEOUT_BUFFER_MS = 2000
const MIN_BEAT_MS = 4000
const MAX_BEAT_MS = 30000

export class BeatNarrator {
  private synth: NarratorSynth
  private Utterance: UtteranceCtor
  private beats: string[] = []
  private lang = 'en-US'
  private callbacks: NarratorCallbacks = {}
  private index = 0
  private state: NarratorState = 'idle'
  private timer: ReturnType<typeof setTimeout> | null = null
  /** True once a beat's advance/error has been handled; guards late events. */
  private settled = false

  constructor(synth?: NarratorSynth, Utterance?: UtteranceCtor) {
    this.synth = synth ?? window.speechSynthesis
    this.Utterance = Utterance ?? window.SpeechSynthesisUtterance
  }

  getState(): NarratorState {
    return this.state
  }

  /** 0-based index of the beat being spoken (or next to speak when paused). */
  get currentBeat(): number {
    return this.index
  }

  /** Start reading `beats` from the first one, cancelling anything in flight. */
  play(beats: string[], lang: string, callbacks: NarratorCallbacks = {}): void {
    this.stop()
    if (beats.length === 0) return
    this.beats = beats
    this.lang = lang
    this.callbacks = callbacks
    this.index = 0
    this.state = 'playing'
    this.speakCurrent()
  }

  /** Pause: cancel the in-flight utterance, keep the beat for `resume`. */
  pause(): void {
    if (this.state !== 'playing') return
    this.clearTimer()
    this.settled = true
    this.synth.cancel()
    this.state = 'paused'
  }

  /** Resume from the paused beat, re-speaking it from its start. */
  resume(): void {
    if (this.state !== 'paused') return
    this.state = 'playing'
    this.speakCurrent()
  }

  /** Stop: cancel everything and reset to the start. */
  stop(): void {
    this.clearTimer()
    this.settled = true
    try {
      this.synth.cancel()
    } catch {
      // The synth may already be gone (e.g. in tests) — stopping is idempotent.
    }
    this.state = 'idle'
    this.index = 0
  }

  private clearTimer(): void {
    if (this.timer !== null) {
      clearTimeout(this.timer)
      this.timer = null
    }
  }

  private speakCurrent(): void {
    if (this.index >= this.beats.length) {
      this.state = 'idle'
      this.callbacks.onDone?.()
      return
    }
    const text = this.beats[this.index]
    const utter = new this.Utterance(text)
    utter.lang = this.lang
    utter.rate = RATE
    const voices = this.synth.getVoices()
    const voice = voices.find((v) => v.lang?.toLowerCase().startsWith(this.lang.toLowerCase().slice(0, 2)))
    if (voice) utter.voice = voice

    this.settled = false
    const advance = () => {
      if (this.settled) return
      this.settled = true
      this.clearTimer()
      this.index += 1
      if (this.state === 'playing') this.speakCurrent()
    }
    utter.onend = advance
    utter.onerror = () => {
      if (this.settled) return
      this.settled = true
      this.clearTimer()
      this.state = 'idle'
      this.callbacks.onError?.()
    }

    // Safety: some browsers never fire onend; advance on a duration estimate.
    const words = text.split(/\s+/).filter(Boolean).length
    const ms = Math.min(
      MAX_BEAT_MS,
      Math.max(MIN_BEAT_MS, words * MS_PER_WORD + BEAT_TIMEOUT_BUFFER_MS),
    )
    this.timer = setTimeout(advance, ms)
    this.callbacks.onBeatStart?.(this.index)
    this.synth.speak(utter)
  }
}
