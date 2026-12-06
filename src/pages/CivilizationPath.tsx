import { Link, useParams } from 'react-router-dom'
import Mascot from '../components/Mascot'
import { getCivilization, lessonCount, usePacks } from '../lib/content'
import { formatSpan } from '../lib/types'
import { useCompletions } from '../lib/useProgress'

export default function CivilizationPath() {
  const { civId } = useParams()
  const { loading } = usePacks()
  const civ = civId ? getCivilization(civId) : undefined
  const { completions } = useCompletions()

  if (!civ) {
    if (loading) {
      return <p className="text-lg text-ink-soft">Loading that path…</p>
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

  // Flatten the path in order and find the first incomplete lesson ("current").
  const pathLessons = civ.eras.flatMap((era) => era.lessons.map((lesson) => ({ era, lesson })))
  const firstIncompleteIndex = pathLessons.findIndex(({ lesson }) => !completions.has(lesson.id))
  const total = lessonCount(civ)
  const done = pathLessons.filter(({ lesson }) => completions.has(lesson.id)).length

  // Node offset for the winding-path feel: left / center / right.
  const offsets = ['justify-start pl-2', 'justify-center', 'justify-end pr-2']

  return (
    <div>
      <Link to={`/civ/${civ.id}`} className="text-sm font-medium text-ink-soft hover:text-rust">
        ← {civ.name} intro
      </Link>
      <header className="mt-2 flex items-center gap-3">
        <Mascot civ={civ} size="small" />
        <div>
          <h1 className="font-serif text-4xl font-bold text-ink">{civ.name}</h1>
          <p className="text-sm font-semibold uppercase tracking-wide text-ink-faint">{civ.spanLabel}</p>
          <p className="mt-2 text-sm font-medium text-ink-soft">
            {done} of {total} lessons complete
          </p>
        </div>
      </header>

      <div className="mt-8">
        {civ.eras.map((era) => (
          <section key={era.id} className="mb-10">
            <div className="card mb-4 px-5 py-4">
              <h2 className="font-serif text-2xl font-bold text-ink">{era.title}</h2>
              <p className="text-sm font-semibold text-rust">{formatSpan(era.startYear, era.endYear)}</p>
              <p className="mt-1 text-sm leading-relaxed text-ink-soft">{era.summary}</p>
            </div>

            {era.lessons.length === 0 ? (
              <p className="rounded-xl border border-dashed border-parchment-line px-4 py-3 text-sm text-ink-faint">
                Lessons for this era are being written — check back in a future content pack.
              </p>
            ) : (
              <ol className="relative flex flex-col gap-3">
                <div
                  className="path-line pointer-events-none absolute bottom-2 left-1/2 top-2 w-0.5 -translate-x-1/2 bg-parchment-line"
                  aria-hidden="true"
                />
                {era.lessons.map((lesson) => {
                  const globalIndex = pathLessons.findIndex((p) => p.lesson.id === lesson.id)
                  const completed = completions.has(lesson.id)
                  const isCurrent = globalIndex === firstIncompleteIndex
                  const locked = !completed && !isCurrent && firstIncompleteIndex !== -1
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
                          completed
                            ? 'border-leaf/40 bg-green-50'
                            : isCurrent
                              ? 'node-current border-rust bg-parchment-card hover:border-rust-dark'
                              : 'border-parchment-line bg-parchment-card opacity-60'
                        }`}
                      >
                        <span
                          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-lg font-bold text-white ${
                            completed ? 'check-pop' : ''
                          }`}
                          style={{ backgroundColor: completed ? '#4f6b3a' : isCurrent ? civ.color : '#8b7f68' }}
                        >
                          {completed ? '✓' : locked ? '🔒' : globalIndex + 1}
                        </span>
                        <span>
                          <span className="block font-serif text-lg font-bold leading-tight text-ink">{lesson.title}</span>
                          <span className="block text-sm text-ink-soft">{lesson.summary}</span>
                          <span className="mt-0.5 block text-xs text-ink-faint">
                            {lesson.steps.length} steps · {completed ? 'Completed' : isCurrent ? 'Up next' : 'Locked'}
                          </span>
                        </span>
                      </Link>
                    </li>
                  )
                })}
              </ol>
            )}
          </section>
        ))}
      </div>
    </div>
  )
}
