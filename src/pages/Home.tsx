import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Mascot from '../components/Mascot'
import { heroImageUrl, lessonCount, usePacks } from '../lib/content'
import { getDueConcepts } from '../lib/db'
import { useCompletions } from '../lib/useProgress'

export default function Home() {
  const { completions } = useCompletions()
  const { packs, loading } = usePacks()
  const [dueCount, setDueCount] = useState(0)

  useEffect(() => {
    void getDueConcepts().then((rows) => setDueCount(rows.length))
  }, [])

  const totalLessons = packs.reduce((n, c) => n + lessonCount(c), 0)
  const doneLessons = packs.reduce(
    (n, c) =>
      n + c.eras.reduce((m, e) => m + e.lessons.filter((l) => completions.has(l.id)).length, 0),
    0,
  )

  return (
    <div>
      <header className="mb-6">
        <h1 className="font-serif text-4xl font-bold leading-tight text-ink">
          Walk through history, one civilization at a time.
        </h1>
        <p className="mt-2 text-lg leading-relaxed text-ink-soft">
          Historia is a free, open-source way to learn history. Each civilization is a path through
          its real story — from founding to fall. Answer, remember, and the path keeps going.
        </p>
        {totalLessons > 0 && (
          <p className="mt-3 text-sm font-medium text-ink-soft">
            {doneLessons} of {totalLessons} lessons complete
          </p>
        )}
      </header>

      {dueCount > 0 && (
        <Link to="/review" className="card mb-6 flex items-center justify-between px-5 py-4">
          <span>
            <span className="block font-serif text-lg font-bold text-ink">Time to review</span>
            <span className="text-sm text-ink-soft">
              {dueCount} idea{dueCount === 1 ? '' : 's'} {dueCount === 1 ? 'is' : 'are'} due for a quick recall — a few minutes keeps them fresh.
            </span>
          </span>
          <span className="rounded-full bg-gold px-3 py-1 text-sm font-bold text-white">Review →</span>
        </Link>
      )}

      <h2 className="mb-3 font-serif text-2xl font-bold text-ink">Choose a civilization</h2>
      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2" aria-busy="true">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="card overflow-hidden" aria-hidden="true">
              <div className="aspect-[16/9] w-full animate-pulse bg-parchment-deep" />
              <div className="px-5 py-4">
                <div className="h-6 w-32 animate-pulse rounded bg-parchment-deep" />
                <div className="mt-2 h-4 w-full animate-pulse rounded bg-parchment-deep" />
              </div>
            </div>
          ))}
          <p className="text-sm text-ink-soft sm:col-span-2">Loading civilizations…</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {packs.map((civ, i) => {
          const total = lessonCount(civ)
          const done = civ.eras.reduce((n, e) => n + e.lessons.filter((l) => completions.has(l.id)).length, 0)
          const pct = total === 0 ? 0 : Math.round((done / total) * 100)
          return (
            <Link
              key={civ.id}
              to={`/civ/${civ.id}`}
              className="card path-node overflow-hidden transition-shadow hover:shadow-card"
              style={{ animationDelay: `${i * 70}ms` }}
            >
              <div className="overflow-hidden">
                <img
                  src={heroImageUrl(civ)}
                  alt={`${civ.name} — ${civ.tagline}`}
                  loading="lazy"
                  className="hero-img aspect-[16/9] w-full object-cover"
                />
              </div>
              <div className="px-5 py-4">
                <div className="flex items-start gap-3">
                  <Mascot civ={civ} size="small" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="font-serif text-2xl font-bold text-ink">{civ.name}</h3>
                      <span className="shrink-0 text-xs font-semibold uppercase tracking-wide text-ink-faint">{civ.spanLabel}</span>
                    </div>
                    <p className="mt-1 text-sm leading-relaxed text-ink-soft">{civ.tagline}</p>
                  </div>
                </div>
                <div className="mt-3">
                  <div className="h-2 w-full overflow-hidden rounded-full bg-parchment-deep">
                    <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: civ.color }} />
                  </div>
                  <p className="mt-1 text-xs text-ink-faint">
                    {total === 0 ? 'Content in progress' : `${done} of ${total} lessons complete`}
                  </p>
                </div>
              </div>
            </Link>
          )
          })}
        </div>
      )}

      <p className="mt-8 text-center text-sm text-ink-faint">
        More civilizations are added as content packs — Rome, Egypt, Byzantium, Han China, Persia, and Greece are just the beginning.
      </p>
    </div>
  )
}
