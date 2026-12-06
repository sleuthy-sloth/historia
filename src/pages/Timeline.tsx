import { Link, useParams } from 'react-router-dom'
import { getCivilization, usePacks } from '../lib/content'
import { journeySpan, pathProgress, visibleEras, type EraVisibility } from '../lib/pathGrowth'
import { formatSpan, formatYear, type Civilization, type Era } from '../lib/types'
import { useCompletions } from '../lib/useProgress'
import type { LessonCompletion } from '../lib/db'

export type EraState = 'completed' | 'current' | 'future'

/**
 * Where an era on the timeline stands, from the same `visibleEras`
 * split the growing path uses — the timeline never re-derives era
 * states with its own logic, so the two views cannot drift apart.
 */
export function eraState(era: Era, visibility: EraVisibility): EraState {
  if (visibility.completed.some((e) => e.id === era.id)) return 'completed'
  if (visibility.current?.id === era.id) return 'current'
  return 'future'
}

/**
 * Where tapping an era leads. Completed and current eras open the path
 * (completed eras replay from there; the current era continues at its
 * first unfinished lesson). Future eras lead nowhere — they are not
 * tappable into lessons.
 */
export function eraDestination(
  civ: Civilization,
  era: Era,
  completions: { has(lessonId: string): boolean },
): { to: string; label: string } | null {
  const state = eraState(era, visibleEras(civ, completions))
  if (state === 'future') return null
  const next = era.lessons.find((l) => !completions.has(l.id))
  if (state === 'current' && next) {
    return { to: `/lesson/${civ.id}/${next.id}`, label: `Continue with ${next.title} →` }
  }
  return { to: `/civ/${civ.id}/path`, label: 'Revisit on the path →' }
}

export interface ScaleSegment {
  eraId: string
  title: string
  /** Left edge as a percentage of the civilization's full span. */
  leftPct: number
  /** Width as a percentage of the civilization's full span. */
  widthPct: number
}

/**
 * A civilization's eras positioned on a true linear year scale, for the
 * small "drawn to scale" strip under the timeline. Gaps between eras
 * (e.g. Egypt's 1069–664 BCE gap) show as empty space, and very short
 * eras are narrow slivers — which is exactly why the main timeline is
 * segmented instead of proportional: a linear scale would crush short
 * eras (Han's 14-year Xin Interregnum next to 211-year Western Han, or
 * Greece's 157-year Classical Period inside a 1900-year Bronze Age)
 * until they were unreadable. Readability wins; the strip keeps the
 * honest proportions visible.
 */
export function scaleSegments(civ: Civilization): ScaleSegment[] {
  if (civ.eras.length === 0) return []
  const start = civ.eras[0].startYear
  const end = civ.eras[civ.eras.length - 1].endYear
  const total = end - start
  if (total <= 0) return civ.eras.map((era) => ({ eraId: era.id, title: era.title, leftPct: 0, widthPct: 0 }))
  return civ.eras.map((era) => ({
    eraId: era.id,
    title: era.title,
    leftPct: ((era.startYear - start) / total) * 100,
    widthPct: Math.max(((era.endYear - era.startYear) / total) * 100, 0),
  }))
}

/**
 * Era timeline — an explorable visual timeline of one civilization's
 * eras, with the learner's position marked. Segmented (one row per era,
 * in chronological order) rather than proportional, so short eras stay
 * readable; a thin strip below shows the same eras drawn to scale.
 */
export default function Timeline() {
  const { civId } = useParams()
  const { loading } = usePacks()
  const civ = civId ? getCivilization(civId) : undefined
  const { completions } = useCompletions()

  if (!civ) {
    if (loading) {
      return <p className="text-lg text-ink-soft">Loading that timeline…</p>
    }
    return (
      <div>
        <p className="text-lg text-ink-soft">That civilization doesn&rsquo;t exist yet.</p>
        <Link to="/" className="btn-ghost mt-4">
          ← Back home
        </Link>
      </div>
    )
  }

  const visibility = visibleEras(civ, completions)
  const span = journeySpan(civ, visibility)
  const { done, total } = pathProgress(civ, completions)
  const segments = scaleSegments(civ)

  return (
    <div>
      <Link to={`/civ/${civ.id}`} className="text-sm font-medium text-ink-soft hover:text-rust">
        ← {civ.name} intro
      </Link>
      <header className="mt-2">
        <p className="text-xs font-semibold uppercase tracking-widest text-ink-faint">{civ.spanLabel}</p>
        <h1 className="mt-1 font-serif text-4xl font-bold text-ink">{civ.name} through time</h1>
        {span !== null && (
          <p className="mt-1 text-sm font-medium text-ink-soft">Your journey so far: {span}</p>
        )}
        {total > 0 && (
          <p className="mt-1 text-sm font-medium text-ink-soft">
            {done} of {total} {total === 1 ? 'lesson' : 'lessons'} complete
          </p>
        )}
      </header>

      <ol className="relative mt-8">
        <div
          className="absolute bottom-2 left-[15px] top-2 w-0.5 bg-parchment-line"
          aria-hidden="true"
        />
        {civ.eras.map((era) => (
          <TimelineEraRow key={era.id} civ={civ} era={era} visibility={visibility} completions={completions} />
        ))}
      </ol>

      <section aria-label="Eras drawn to scale" className="mt-10">
        <h2 className="font-serif text-lg font-bold text-ink">Drawn to scale</h2>
        <p className="mt-1 text-sm leading-relaxed text-ink-soft">
          The same eras on a true year scale — some eras lasted far longer than others, and the
          gaps between them are real.
        </p>
        <div
          className="relative mt-3 h-6 w-full overflow-hidden rounded-full bg-parchment-deep"
          role="img"
          aria-label={`${civ.name} eras drawn to scale, ${civ.spanLabel}`}
        >
          {segments.map((seg) => {
            const era = civ.eras.find((e) => e.id === seg.eraId)!
            const state = eraState(era, visibility)
            return (
              <span
                key={seg.eraId}
                title={`${seg.title} — ${formatSpan(era.startYear, era.endYear)}`}
                className="absolute top-0 h-full"
                style={{
                  left: `${seg.leftPct}%`,
                  width: `${seg.widthPct}%`,
                  backgroundColor: state === 'future' ? '#ddd2b8' : state === 'current' ? civ.color : '#4f6b3a',
                  opacity: state === 'future' ? 0.7 : 1,
                }}
              />
            )
          })}
        </div>
        <p className="mt-2 flex justify-between text-xs text-ink-faint">
          <span>{formatYear(civ.eras[0].startYear)}</span>
          <span>{formatYear(civ.eras[civ.eras.length - 1].endYear)}</span>
        </p>
      </section>

      <Link to={`/civ/${civ.id}/path`} className="btn-primary mt-8 w-full">
        Back to the path →
      </Link>
    </div>
  )
}

function TimelineEraRow({
  civ,
  era,
  visibility,
  completions,
}: {
  civ: Civilization
  era: Era
  visibility: EraVisibility
  completions: Map<string, LessonCompletion>
}) {
  const state = eraState(era, visibility)
  const destination = eraDestination(civ, era, completions)
  const lessonLabel =
    era.lessons.length === 0
      ? 'Coming soon'
      : `${era.lessons.length} ${era.lessons.length === 1 ? 'lesson' : 'lessons'}`

  const dot =
    state === 'completed' ? (
      <span
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-base font-bold text-white"
        style={{ backgroundColor: '#4f6b3a' }}
        aria-hidden="true"
      >
        ✓
      </span>
    ) : state === 'current' ? (
      <span
        className="h-8 w-8 shrink-0 rounded-full border-4 border-parchment-card"
        style={{ backgroundColor: civ.color }}
        aria-hidden="true"
      />
    ) : (
      <span
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 border-parchment-line bg-parchment text-xs font-bold text-ink-faint"
        aria-hidden="true"
      >
        🔒
      </span>
    )

  const body = (
    <>
      <span className="block font-serif text-xl font-bold leading-tight text-ink">{era.title}</span>
      <span className="block text-sm font-semibold text-rust">{formatSpan(era.startYear, era.endYear)}</span>
      <span className="mt-1 block text-sm leading-relaxed text-ink-soft">{era.summary}</span>
      <span className="mt-2 flex flex-wrap items-center gap-2 text-xs">
        <span className="text-ink-faint">{lessonLabel}</span>
        <span
          className={`rounded-full px-2 py-0.5 font-semibold ${
            state === 'completed'
              ? 'bg-green-100 text-leaf'
              : state === 'current'
                ? 'bg-gold-pale text-rust-dark'
                : 'bg-parchment-deep text-ink-faint'
          }`}
        >
          {state === 'completed' ? 'Completed' : state === 'current' ? 'You are here' : 'Ahead'}
        </span>
        {destination && <span className="font-medium text-ink-soft">{destination.label}</span>}
        {state === 'future' && <span className="text-ink-faint">Opens when you finish the era before it.</span>}
      </span>
    </>
  )

  return (
    <li className="relative flex gap-4 pb-6 pl-0">
      <span className="relative z-10">{dot}</span>
      {destination ? (
        <Link
          to={destination.to}
          className={`card path-node block flex-1 px-5 py-4 transition-shadow hover:shadow-card ${
            state === 'current' ? 'border-2' : ''
          }`}
          style={state === 'current' ? { borderColor: civ.color } : undefined}
          aria-label={`${era.title}, ${formatSpan(era.startYear, era.endYear)} — ${state === 'completed' ? 'completed' : 'current era'}. ${destination.label}`}
        >
          {body}
        </Link>
      ) : (
        <div className="card block flex-1 px-5 py-4 opacity-70" aria-label={`${era.title}, ${formatSpan(era.startYear, era.endYear)} — ahead, not open yet.`}>
          {body}
        </div>
      )}
    </li>
  )
}
