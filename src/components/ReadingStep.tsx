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
const YEAR_PATTERN = /\d{1,4}\s*(?:BCE|CE)/

/** The first year-like token in a beat ("753 BCE"), if it has one — set big as display type. */
function firstYear(beat: string): string | null {
  const match = YEAR_PATTERN.exec(beat)
  return match ? match[0] : null
}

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

  const listenPillClass =
    'inline-flex items-center gap-1.5 rounded-full border border-gold bg-parchment-card px-3 py-1.5 text-sm font-semibold text-rust-dark transition-all hover:bg-gold-pale active:scale-[0.98]'

  // The narration control sits in the beat footer, next to the beat count,
  // mockup style — a Listen pill when idle, Pause/Stop while playing,
  // Resume/Stop while paused.
  const listenControls = canNarrate ? (
    <div className="flex flex-wrap items-center justify-end gap-2">
      {narrState === 'idle' && (
        <button type="button" className={listenPillClass} onClick={startNarration}>
          <svg width="11" height="12" viewBox="0 0 11 12" fill="currentColor" aria-hidden="true">
            <path d="M0 0 L11 6 L0 12 Z" />
          </svg>
          Listen
        </button>
      )}
      {narrState === 'playing' && (
        <>
          <button type="button" className={listenPillClass} onClick={pauseNarration}>
            ⏸ Pause
          </button>
          <button type="button" className={listenPillClass} onClick={stopNarration}>
            ■ Stop
          </button>
        </>
      )}
      {narrState === 'paused' && (
        <>
          <button type="button" className={listenPillClass} onClick={resumeNarration}>
            ▶ Resume
          </button>
          <button type="button" className={listenPillClass} onClick={stopNarration}>
            ■ Stop
          </button>
        </>
      )}
    </div>
  ) : null

  const narrStatus =
    narrState === 'playing'
      ? `Listening… beat ${narrBeat + 1} of ${beats.length}`
      : narrState === 'paused'
        ? `Paused at beat ${narrBeat + 1} of ${beats.length}`
        : null

  return (
    <div className="card mt-4 px-5 py-6">
      <h2 className="text-xs font-semibold uppercase tracking-widest text-gold">{title}</h2>
      {image && (
        <figure className="mt-4">
          <img
            src={image.url}
            alt={image.caption}
            loading="lazy"
            className="w-full rounded-xl border border-parchment-line shadow-card"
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
          const year = firstYear(beat)
          // The mascot row carries the top margin itself; a bare beat
          // carries its own. The first beat always gets the drop cap.
          // A beat with a year gets the year set big above its text.
          const beatClass = `beat-in font-serif text-lg leading-relaxed text-ink ${
            isFirst ? 'drop-cap' : ''
          } ${year ? 'mt-2' : ''}`
          const text = (
            <div>
              {year ? <p className="display-date beat-in">{year}</p> : null}
              <p className={beatClass}>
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
            </div>
          )
          if (!withMascot) {
            return (
              <div key={i} className={isFirst ? 'mt-3' : 'mt-4'}>
                {text}
              </div>
            )
          }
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
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm text-ink-faint">
              Beat {revealed} of {beats.length}
            </p>
            {listenControls}
          </div>
          {narrStatus ? <p className="mt-1 text-right text-xs text-ink-faint">{narrStatus}</p> : null}
          {narrError ? (
            <p className="mt-1 text-right text-xs text-ink-faint">
              Couldn&rsquo;t play audio in this browser — the text is above.
            </p>
          ) : null}
          <button
            type="button"
            className="btn-ghost mt-3 w-full"
            onClick={() => setRevealed((r) => Math.min(r + 1, beats.length))}
          >
            Keep reading →
          </button>
        </div>
      ) : (
        <div className="mt-6">
          {listenControls ? <div className="mb-3 flex justify-end">{listenControls}</div> : null}
          {narrStatus ? <p className="mb-2 text-right text-xs text-ink-faint">{narrStatus}</p> : null}
          {narrError ? (
            <p className="mb-2 text-right text-xs text-ink-faint">
              Couldn&rsquo;t play audio in this browser — the text is above.
            </p>
          ) : null}
          <button type="button" className="btn-primary w-full" onClick={handleAdvance}>
            {advanceLabel}
          </button>
        </div>
      )}
    </div>
  )
}
