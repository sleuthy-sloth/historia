import { useState } from 'react'
import { Link } from 'react-router-dom'
import type { LessonCompletion } from '../lib/db'
import { journeySpan, pathProgress, visibleEras } from '../lib/pathGrowth'
import { formatSpan, type Civilization, type Era } from '../lib/types'

/**
 * The growing path — one implementation shared by Home and the
 * /civ/:civId/path route.
 *
 * The path starts short and grows longer as the centuries pass:
 *   - completed eras are slim summary rows (tap to expand and replay),
 *   - the current era is fully open, lesson nodes and all,
 *   - future eras are just names on the horizon — no lesson nodes, no links.
 *
 * The growing path itself is the progress signal: no streaks, XP, levels,
 * hearts, or scores — only the existing "N of M lessons complete" wording.
 */
export default function GrowingPath({
  civ,
  completions,
}: {
  civ: Civilization
  completions: Map<string, LessonCompletion>
}) {
  const visibility = visibleEras(civ, completions)
  const { completed, current, future } = visibility
  const { done, total } = pathProgress(civ, completions)
  const span = journeySpan(civ, visibility)

  // Which completed eras are expanded (default: all collapsed).
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set())

  // Flatten the path in order and find the first incomplete lesson
  // ("current") — the same rule the path page has always used.
  const pathLessons = civ.eras.flatMap((era) => era.lessons.map((lesson) => ({ era, lesson })))
  const firstIncompleteIndex = pathLessons.findIndex(({ lesson }) => !completions.has(lesson.id))

  // Node offset for the winding-path feel: left / center / right.
  const offsets = ['justify-start pl-2', 'justify-center', 'justify-end pr-2']

  function toggleExpanded(eraId: string) {
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(eraId)) next.delete(eraId)
      else next.add(eraId)
      return next
    })
  }

  function renderEraCard(era: Era) {
    return (
      <div className="card mb-4 px-5 py-4">
        <h2 className="font-serif text-2xl font-bold text-ink">{era.title}</h2>
        <p className="text-sm font-semibold text-rust">{formatSpan(era.startYear, era.endYear)}</p>
        <p className="mt-1 text-sm leading-relaxed text-ink-soft">{era.summary}</p>
      </div>
    )
  }

  function renderLessonNodes(era: Era) {
    if (era.lessons.length === 0) {
      return (
        <p className="rounded-xl border border-dashed border-parchment-line px-4 py-3 text-sm text-ink-faint">
          Lessons for this era are being written — check back in a future content pack.
        </p>
      )
    }
    return (
      <ol className="relative flex flex-col gap-3">
        <div
          className="path-line pointer-events-none absolute bottom-2 left-1/2 top-2 w-0.5 -translate-x-1/2 bg-parchment-line"
          aria-hidden="true"
        />
        {era.lessons.map((lesson) => {
          const globalIndex = pathLessons.findIndex((p) => p.lesson.id === lesson.id)
          const completedLesson = completions.has(lesson.id)
          const isCurrent = globalIndex === firstIncompleteIndex
          const locked = !completedLesson && !isCurrent && firstIncompleteIndex !== -1
          const offset = offsets[globalIndex % offsets.length]
          return (
            <li
              key={lesson.id}
              className={`path-node relative z-10 flex ${offset}`}
              style={{ animationDelay: `${globalIndex * 70}ms` }}
            >
              <Link
                to={locked ? '#' : `/lesson/${civ.id}/${lesson.id}`}
                onClick={(e) => {
                  if (locked) e.preventDefault()
                }}
                aria-disabled={locked}
                className={`flex w-full max-w-sm items-center gap-4 rounded-2xl border px-4 py-3 shadow-card transition-colors ${
                  completedLesson
                    ? 'border-leaf/40 bg-green-50'
                    : isCurrent
                      ? 'node-current border-rust bg-parchment-card hover:border-rust-dark'
                      : 'border-parchment-line bg-parchment-card opacity-60'
                }`}
              >
                <span
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-lg font-bold text-white ${
                    completedLesson ? 'check-pop' : ''
                  }`}
                  style={{ backgroundColor: completedLesson ? '#4f6b3a' : isCurrent ? civ.color : '#8b7f68' }}
                >
                  {completedLesson ? '✓' : locked ? '🔒' : globalIndex + 1}
                </span>
                <span>
                  <span className="block font-serif text-lg font-bold leading-tight text-ink">{lesson.title}</span>
                  <span className="block text-sm text-ink-soft">{lesson.summary}</span>
                  <span className="mt-0.5 block text-xs text-ink-faint">
                    {lesson.steps.length} steps · {completedLesson ? 'Completed' : isCurrent ? 'Up next' : 'Locked'}
                  </span>
                </span>
              </Link>
            </li>
          )
        })}
      </ol>
    )
  }

  return (
    <div>
      {span !== null && (
        <p className="text-sm font-medium text-ink-soft">Your journey so far: {span}</p>
      )}
      {total > 0 && (
        <p className="mt-1 text-sm font-medium text-ink-soft">
          {done} of {total} {total === 1 ? 'lesson' : 'lessons'} complete
        </p>
      )}
      <p className="mt-2">
        <Link to={`/civ/${civ.id}/timeline`} className="text-sm font-medium text-rust hover:text-rust-dark">
          View the full timeline →
        </Link>
      </p>

      <div className="mt-8">
        {completed.map((era) => (
          <section key={era.id} className="mb-10">
            <button
              type="button"
              onClick={() => toggleExpanded(era.id)}
              aria-expanded={expanded.has(era.id)}
              className="card flex w-full items-center gap-3 px-5 py-3 text-left transition-shadow hover:shadow-card"
            >
              <span
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-base font-bold text-white"
                style={{ backgroundColor: '#4f6b3a' }}
                aria-hidden="true"
              >
                ✓
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-serif text-lg font-bold leading-tight text-ink">{era.title}</span>
                <span className="block text-xs text-ink-faint">
                  {formatSpan(era.startYear, era.endYear)} · {era.lessons.length} of {era.lessons.length}{' '}
                  {era.lessons.length === 1 ? 'lesson' : 'lessons'} complete
                </span>
              </span>
              <span className="shrink-0 text-sm text-ink-faint" aria-hidden="true">
                {expanded.has(era.id) ? '▴' : '▾'}
              </span>
            </button>
            {expanded.has(era.id) && (
              <div className="mt-4">
                {renderEraCard(era)}
                {renderLessonNodes(era)}
              </div>
            )}
          </section>
        ))}

        {current !== null && (
          <section className="mb-10">
            {renderEraCard(current)}
            {renderLessonNodes(current)}
          </section>
        )}

        {(future.length > 0 || current === null) && (
          <section aria-label="The centuries ahead" className="mb-10">
            <h2 className="mb-3 font-serif text-xl font-bold text-ink-faint">The centuries ahead</h2>
            {current === null ? (
              <p className="text-sm leading-relaxed text-ink-soft">You&rsquo;ve walked the whole path.</p>
            ) : (
              <div className="rounded-2xl border border-dashed border-parchment-line px-5 py-3 opacity-70">
                <ol>
                  {future.map((era) => (
                    <li key={era.id} className="flex items-baseline justify-between gap-3 py-1.5">
                      <span className="font-serif font-bold text-ink-soft">{era.title}</span>
                      <span className="shrink-0 text-xs text-ink-faint">
                        {formatSpan(era.startYear, era.endYear)}
                      </span>
                    </li>
                  ))}
                </ol>
                <p className="mt-2 text-xs leading-relaxed text-ink-faint">
                  Each era opens as you finish the one before it.
                </p>
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  )
}
