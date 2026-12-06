// @vitest-environment node
/**
 * Tests for the BeatNarrator with a mock speechSynthesis — no browser, no
 * real audio. The mock captures utterances and lets the test fire onend /
 * onerror by hand, so every transition is exercised deterministically.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { BeatNarrator, type NarratorSynth, type UtteranceCtor } from './narration'

class MockUtterance {
  text: string
  lang = ''
  rate = 1
  voice: SpeechSynthesisVoice | null = null
  onend: (() => void) | null = null
  onerror: (() => void) | null = null
  constructor(text: string) {
    this.text = text
  }
}

class MockSynth {
  spoken: MockUtterance[] = []
  cancelled = 0
  voices: SpeechSynthesisVoice[] = []
  speak(u: MockUtterance) {
    this.spoken.push(u)
  }
  cancel() {
    this.cancelled += 1
  }
  getVoices() {
    return this.voices
  }
}

const asSynth = (m: MockSynth) => m as unknown as NarratorSynth
const asCtor = MockUtterance as unknown as UtteranceCtor

const BEATS = ['First beat here.', 'Second beat follows.', 'Third and last.']

function makeNarrator() {
  const synth = new MockSynth()
  const narrator = new BeatNarrator(asSynth(synth), asCtor)
  return { synth, narrator }
}

describe('BeatNarrator', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('speaks the first beat on play, with the lesson language and rate', () => {
    const { synth, narrator } = makeNarrator()
    const started: number[] = []
    narrator.play(BEATS, 'en-US', { onBeatStart: (i) => started.push(i) })
    expect(narrator.getState()).toBe('playing')
    expect(narrator.currentBeat).toBe(0)
    expect(synth.spoken).toHaveLength(1)
    expect(synth.spoken[0].text).toBe('First beat here.')
    expect(synth.spoken[0].lang).toBe('en-US')
    expect(synth.spoken[0].rate).toBe(0.85)
    expect(started).toEqual([0])
  })

  it('advances beat by beat on onend and calls onDone at the end', () => {
    const { synth, narrator } = makeNarrator()
    const started: number[] = []
    let done = false
    narrator.play(BEATS, 'en-US', {
      onBeatStart: (i) => started.push(i),
      onDone: () => {
        done = true
      },
    })
    synth.spoken[0].onend?.()
    expect(synth.spoken).toHaveLength(2)
    expect(synth.spoken[1].text).toBe('Second beat follows.')
    expect(started).toEqual([0, 1])
    synth.spoken[1].onend?.()
    expect(synth.spoken).toHaveLength(3)
    synth.spoken[2].onend?.()
    expect(narrator.getState()).toBe('idle')
    expect(done).toBe(true)
    expect(synth.spoken).toHaveLength(3)
  })

  it('pauses by cancelling and resumes the same beat from its start', () => {
    const { synth, narrator } = makeNarrator()
    narrator.play(BEATS, 'en-US')
    synth.spoken[0].onend?.()
    expect(narrator.currentBeat).toBe(1)
    const cancelledBefore = synth.cancelled
    narrator.pause()
    expect(narrator.getState()).toBe('paused')
    expect(synth.cancelled).toBe(cancelledBefore + 1)
    expect(narrator.currentBeat).toBe(1)
    narrator.resume()
    expect(narrator.getState()).toBe('playing')
    expect(synth.spoken).toHaveLength(3)
    expect(synth.spoken[2].text).toBe('Second beat follows.')
  })

  it('stops cleanly, resets to the start, and ignores late onend events', () => {
    const { synth, narrator } = makeNarrator()
    narrator.play(BEATS, 'en-US')
    const first = synth.spoken[0]
    narrator.stop()
    expect(narrator.getState()).toBe('idle')
    expect(narrator.currentBeat).toBe(0)
    first.onend?.()
    expect(synth.spoken).toHaveLength(1)
    expect(narrator.getState()).toBe('idle')
  })

  it('playing again restarts from the first beat', () => {
    const { synth, narrator } = makeNarrator()
    narrator.play(BEATS, 'en-US')
    synth.spoken[0].onend?.()
    narrator.play(BEATS, 'en-US')
    expect(narrator.currentBeat).toBe(0)
    expect(synth.spoken.at(-1)?.text).toBe('First beat here.')
  })

  it('stops on utterance error and calls onError', () => {
    const { synth, narrator } = makeNarrator()
    let errored = false
    narrator.play(BEATS, 'en-US', {
      onError: () => {
        errored = true
      },
    })
    synth.spoken[0].onerror?.()
    expect(narrator.getState()).toBe('idle')
    expect(errored).toBe(true)
    expect(synth.spoken).toHaveLength(1)
  })

  it('advances on the safety timer when onend never fires', () => {
    const { synth, narrator } = makeNarrator()
    const started: number[] = []
    // "Hello world" is 2 words: max(4000, 2*500 + 2000) = 4000ms.
    narrator.play(['Hello world', 'Next beat here'], 'en-US', {
      onBeatStart: (i) => started.push(i),
    })
    expect(synth.spoken).toHaveLength(1)
    vi.advanceTimersByTime(3999)
    expect(synth.spoken).toHaveLength(1)
    vi.advanceTimersByTime(1)
    expect(synth.spoken).toHaveLength(2)
    expect(started).toEqual([0, 1])
  })

  it('does nothing for an empty beat list', () => {
    const { synth, narrator } = makeNarrator()
    narrator.play([], 'en-US')
    expect(narrator.getState()).toBe('idle')
    expect(synth.spoken).toHaveLength(0)
  })

  it('pause and resume are no-ops when not playing', () => {
    const { synth, narrator } = makeNarrator()
    narrator.pause()
    narrator.resume()
    expect(narrator.getState()).toBe('idle')
    expect(synth.cancelled).toBe(0)
    expect(synth.spoken).toHaveLength(0)
  })

  it('picks the first voice matching the language prefix, like listen steps', () => {
    const { synth, narrator } = makeNarrator()
    synth.voices = [
      { lang: 'en-GB' } as SpeechSynthesisVoice,
      { lang: 'en-US' } as SpeechSynthesisVoice,
    ]
    narrator.play(['Hello'], 'en-US')
    expect(synth.spoken[0].voice?.lang).toBe('en-GB')
  })

  it('leaves the voice unset when no voice matches', () => {
    const { synth, narrator } = makeNarrator()
    synth.voices = [{ lang: 'fr-FR' } as SpeechSynthesisVoice]
    narrator.play(['Hello'], 'en-US')
    expect(synth.spoken[0].voice).toBeNull()
  })
})
