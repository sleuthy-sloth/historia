import type { Civilization } from '../lib/types'
import { mascotImageUrl } from '../lib/content'

type MascotSize = 'tiny' | 'small' | 'large'

const SIZES: Record<MascotSize, string> = {
  tiny: 'h-8 w-8',
  small: 'h-12 w-12',
  large: 'h-28 w-28 sm:h-36 sm:w-36',
}

/**
 * A civilization's mascot — the famous ruler who guides the learner.
 * Round portrait (the bob animation is disabled for prefers-reduced-motion
 * by the global rule in index.css). Pass `speech` to put the mascot's words
 * in a speech bubble next to the portrait.
 */
export default function Mascot({
  civ,
  size = 'small',
  speech,
  className = '',
}: {
  civ: Civilization
  size?: MascotSize
  /** Optional line spoken by the mascot, shown in a speech bubble. */
  speech?: string
  className?: string
}) {
  const m = civ.mascot
  const portrait = (
    <img
      src={mascotImageUrl(civ)}
      alt={`${m.name}, ${m.title} — your guide to ${civ.name}`}
      className={`mascot-bob shrink-0 rounded-full object-cover ring-2 ring-parchment-line ${SIZES[size]}`}
    />
  )

  // No speech: just the portrait. A <span> (not a <div>) so this stays valid
  // inside <p> elements, e.g. the correct-answer encouragement line.
  if (!speech) return <span className={className}>{portrait}</span>

  return (
    <div className={`flex items-start gap-3 ${className}`}>
      {portrait}
      <div className="relative min-w-0 flex-1 rounded-2xl rounded-tl-sm border border-parchment-line bg-parchment-card px-4 py-3 shadow-card">
        <p className="font-serif text-lg leading-snug text-ink">{speech}</p>
        <p className="mt-1 text-xs font-semibold uppercase tracking-wide text-ink-faint">
          {m.name} · {m.title}
        </p>
      </div>
    </div>
  )
}
