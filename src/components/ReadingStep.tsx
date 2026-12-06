import { useEffect, useMemo, useRef, useState } from 'react'
import Mascot from './Mascot'
import { BeatNarrator } from '../lib/narration'
import { boldFirstYear, splitIntoBeats } from '../lib/reading'
import { useSettings } from '../lib/settings'
import { speechSupported } from '../lib/speech'
import type { Civilization, ContentImage } from '../lib/types'

/**
 * A reading step, paced instead of dumped: the prose is split into short
 * beats and revealed one at a time, so the first paint is never a wall of
 * text. The mascot drops in beside every third beat as visual breathing
 * room. The step's text is never rewritten — only chunked.
 *
 * Narration ("Listen to this lesson") reads the chunk's beats aloud with
 * on-device speech synthesis and auto-advances, revealing each beat as it
 * starts. It never autoplays — it starts only on a tap — and it stops
 * cleanly on pause, stop, unmount, or advancing to the next step. The
 * control is hidden when the sound setting is off (the same rule as the
 * listen steps, which hide their speaker button) or when the browser has
 * no speech synthesis, so it can never be a broken button.
 */
export default function ReadingStep({
  title,
  body,
  image,
  civ,
  advanceLabel,
  onAdvance,
}: {
  title: string
  body: string
  image?: ContentImage
  civ: Civilization
  /** Label for the final button, e.g. "Continue →" or "Finish lesson". */
  advanceLabel: string
  onAdvance: () => void
}) {
  const beats = useMemo(() => splitIntoBeats(body), [body])
  const [revealed, setRevealed] = useState(1)
  const allRevealed = revealed >= beats.length

  const { sound } = useSettings()
  const canNarrate = sound && speechSupported()
  const [narrState, setNarrState] = useState<'idle' | 'playing' | 'paused'>('idle')
  const [narrBeat, setNarrBeat] = useState(0)
  const [narrError, setNarrError] = useState(false)
  const narratorRef = useRef<BeatNarrator | null>(null)

  // One narrator per mounted step; unmounting (leaving the step, exiting
  // the lesson) stops any in-flight utterance.
  useEffect(() => {
    if (!canNarrate) return
    const narrator = new BeatNarrator()
    narratorRef.current = narrator
    return () => {
      narrator.stop()
      narratorRef.current = null
    }
  }, [canNarrate])

  const startNarration = () => {
    const narrator = narratorRef.current
    if (!narrator) return
    setNarrError(false)
    narrator.play(beats, 'en-US', {
      onBeatStart: (i) => {
        setNarrBeat(i)
        // Reveal the beat being spoken, so the audio matches the visible text.
        setRevealed((r) => Math.max(r, i + 1))
        setNarrState('playing')
      },
      // onBeatStart sets 'playing'; onError / onDone set 'idle'. Deliberately
      // no unconditional setNarrState('playing') here: if the utterance
      // errors synchronously (a browser with no voices), onError must win
      // and the control must return to idle instead of claiming to play.
      onDone: () => setNarrState('idle'),
      onError: () => {
        setNarrState('idle')
        setNarrError(true)
      },
    })
  }

  const pauseNarration = () => {
    narratorRef.current?.pause()
    setNarrState('paused')
  }

  const resumeNarration = () => {
    narratorRef.current?.resume()
    setNarrState('playing')
  }

  const stopNarration = () => {
    narratorRef.current?.stop()
    setNarrState('idle')
  }

  const handleAdvance = () => {
    stopNarration()
    onAdvance()
  }

  return (
    <div className="card mt-4 px-5 py-6">
      <h2 className="font-serif text-2xl font-bold text-ink">{title}</h2>
      {canNarrate && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {narrState === 'idle' && (
            <button type="button" className="btn-ghost" onClick={startNarration}>
              🔊 Listen to this lesson
            </button>
          )}
          {narrState === 'playing' && (
            <>
              <button type="button" className="btn-ghost" onClick={pauseNarration}>
                ⏸ Pause
              </button>
              <button type="button" className="btn-ghost" onClick={stopNarration}>
                ■ Stop
              </button>
              <span className="text-sm text-ink-faint">
                Listening… beat {narrBeat + 1} of {beats.length}
              </span>
            </>
          )}
          {narrState === 'paused' && (
            <>
              <button type="button" className="btn-ghost" onClick={resumeNarration}>
                ▶ Resume
              </button>
              <button type="button" className="btn-ghost" onClick={stopNarration}>
                ■ Stop
              </button>
              <span className="text-sm text-ink-faint">
                Paused at beat {narrBeat + 1} of {beats.length}
              </span>
            </>
          )}
          {narrError && (
            <span className="text-sm text-ink-faint">
              Couldn&rsquo;t play audio in this browser — the text is above.
            </span>
          )}
        </div>
      )}
      {image && (
        <figure className="mt-4">
          <img
            src={image.url}
            alt={image.caption}
            loading="lazy"
            className="w-full rounded-xl"
            onError={(e) => {
              ;(e.target as HTMLImageElement).style.display = 'none'
            }}
          />
          <figcaption className="mt-2 text-xs leading-relaxed text-ink-faint">
            {image.caption} <span className="italic">({image.credit})</span>
          </figcaption>
        </figure>
      )}

      <div
        className="mt-2"
        onClick={() => {
          if (!allRevealed) setRevealed((r) => Math.min(r + 1, beats.length))
        }}
      >
        {beats.slice(0, revealed).map((beat, i) => {
          const isFirst = i === 0
          const withMascot = (i + 1) % 3 === 0
          // The mascot row carries the top margin itself; a bare beat
          // carries its own. The first beat always gets the drop cap.
          const beatClass = `beat-in font-serif text-lg leading-relaxed text-ink ${
            isFirst ? 'drop-cap' : ''
          } ${withMascot ? '' : isFirst ? 'mt-3' : 'mt-4'}`
          const text = (
            <p key={i} className={beatClass}>
              {boldFirstYear(beat).map((seg, j) =>
                seg.bold ? (
                  <strong key={j} className="text-rust">
                    {seg.text}
                  </strong>
                ) : (
                  <span key={j}>{seg.text}</span>
                ),
              )}
            </p>
          )
          if (!withMascot) return text
          return (
            <div key={i} className="mt-4 flex items-start gap-3">
              <span className="mt-1 shrink-0">
                <Mascot civ={civ} size="tiny" />
              </span>
              <div className="min-w-0 flex-1">{text}</div>
            </div>
          )
        })}
      </div>

      {!allRevealed ? (
        <div className="mt-6">
          <p className="text-center text-sm text-ink-faint">
            Beat {revealed} of {beats.length}
          </p>
          <button
            type="button"
            className="btn-primary mt-2 w-full"
            onClick={() => setRevealed((r) => Math.min(r + 1, beats.length))}
          >
            Keep reading →
          </button>
        </div>
      ) : (
        <button type="button" className="btn-primary mt-6 w-full" onClick={handleAdvance}>
          {advanceLabel}
        </button>
      )}
    </div>
  )
}
