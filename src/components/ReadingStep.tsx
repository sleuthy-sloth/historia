import { useMemo, useState } from 'react'
import Mascot from './Mascot'
import { boldFirstYear, splitIntoBeats } from '../lib/reading'
import type { Civilization, ContentImage } from '../lib/types'

/**
 * A reading step, paced instead of dumped: the prose is split into short
 * beats and revealed one at a time, so the first paint is never a wall of
 * text. The mascot drops in beside every third beat as visual breathing
 * room. The step's text is never rewritten — only chunked.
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

  return (
    <div className="card mt-4 px-5 py-6">
      <h2 className="font-serif text-2xl font-bold text-ink">{title}</h2>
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
        <button type="button" className="btn-primary mt-6 w-full" onClick={onAdvance}>
          {advanceLabel}
        </button>
      )}
    </div>
  )
}
