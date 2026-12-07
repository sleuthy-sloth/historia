import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import GrowingPath from '../components/GrowingPath'
import Mascot from '../components/Mascot'
import { setActiveCiv, useActiveCiv } from '../lib/activeCiv'
import { getCivilization, heroImageUrl, lessonCount, mascotImageUrl, usePacks } from '../lib/content'
import { getActivityTimes, getDueConcepts, type LessonCompletion } from '../lib/db'
import { useSettings } from '../lib/settings'
import { currentStreak } from '../lib/streak'
import { useCompletions } from '../lib/useProgress'
import { countKeyIdeas } from './KeyIdeas'

/** Quiet invitation to the key-ideas collection, shown on both Home views. */
function KeyIdeasCard({ ideaCount }: { ideaCount: number }) {
  return (
    <Link to="/ideas" className="card mb-6 flex items-center justify-between px-5 py-4">
      <span>
        <span className="block font-serif text-lg font-bold text-ink">Key ideas</span>
        <span className="text-sm text-ink-soft">
          {ideaCount > 0
            ? `${ideaCount} ${ideaCount === 1 ? 'idea' : 'ideas'} from finished lessons, collected in one place to flip back through.`
            : 'Ideas from finished lessons will collect here, ready to flip back through.'}
        </span>
      </span>
      <span className="shrink-0 rounded-full bg-parchment-deep px-3 py-1 text-sm font-bold text-ink-soft">
        Browse →
      </span>
    </Link>
  )
}

/** Optional day streak (Settings > Day streak). Off by default; computed from stored activity, nothing new is saved. */
function StreakChip({ completions }: { completions: Map<string, LessonCompletion> }) {
  const { showStreak } = useSettings()
  const [days, setDays] = useState<number | null>(null)

  useEffect(() => {
    if (!showStreak) return
    void getActivityTimes().then((times) => setDays(currentStreak(times)))
  }, [showStreak, completions])

  if (!showStreak || days === null) return null
  return (
    <p className="mb-5 text-sm font-semibold text-rust">
      {days > 0
        ? `${days} ${days === 1 ? 'day' : 'days'} in a row. Keep it going.`
        : 'Learn something today to start a day streak.'}
    </p>
  )
}

export default function Home() {
  const { completions } = useCompletions()
  const { packs, loading } = usePacks()
  const [dueCount, setDueCount] = useState(0)
  const activeCivId = useActiveCiv()
  // A saved id that matches no loaded pack is stale — treat it as not chosen.
  const activeCiv = activeCivId ? getCivilization(activeCivId) : undefined

  useEffect(() => {
    void getDueConcepts().then((rows) => setDueCount(rows.length))
  }, [])

  // While packs are still loading, a saved id that hasn't resolved yet is
  // not stale — wait instead of flashing the picker.
  if (activeCivId && !activeCiv && loading) {
    return <p className="text-lg text-ink-soft">Loading your path…</p>
  }

  if (!activeCiv) {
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
        </header>

        <StreakChip completions={completions} />
        <h2 className="mb-3 font-serif text-2xl font-bold text-ink">Which civilization calls to you?</h2>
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
              const done = civ.eras.reduce(
                (n, e) => n + e.lessons.filter((l) => completions.has(l.id)).length,
                0,
              )
              const pct = total === 0 ? 0 : Math.round((done / total) * 100)
              return (
                <button
                  key={civ.id}
                  type="button"
                  onClick={() => setActiveCiv(civ.id)}
                  className="card path-node overflow-hidden text-left transition-shadow hover:shadow-card"
                  style={{ animationDelay: `${i * 70}ms` }}
                >
                  <span className="block overflow-hidden">
                    <img
                      src={heroImageUrl(civ)}
                      alt={`${civ.name} — ${civ.tagline}`}
                      loading="lazy"
                      className="hero-img aspect-[16/9] w-full object-cover"
                    />
                  </span>
                  <span className="block px-5 py-4">
                    <span className="flex items-start gap-3">
                      <Mascot civ={civ} size="small" />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-baseline justify-between gap-2">
                          <span className="font-serif text-2xl font-bold text-ink">{civ.name}</span>
                          <span className="shrink-0 text-xs font-semibold uppercase tracking-wide text-ink-faint">
                            {civ.spanLabel}
                          </span>
                        </span>
                        <span className="mt-1 block text-sm leading-relaxed text-ink-soft">{civ.tagline}</span>
                      </span>
                    </span>
                    <span className="mt-3 block">
                      <span className="block h-2 w-full overflow-hidden rounded-full bg-parchment-deep">
                        <span
                          className="block h-full rounded-full"
                          style={{ width: `${pct}%`, backgroundColor: civ.color }}
                        />
                      </span>
                      <span className="mt-1 block text-xs text-ink-faint">
                        {total === 0 ? 'Content in progress' : `${done} of ${total} lessons complete`}
                      </span>
                    </span>
                  </span>
                </button>
              )
            })}
          </div>
        )}

        <p className="mt-4 text-center text-sm text-ink-soft">You can switch civilizations anytime from Home.</p>
        <div className="mt-6">
          <KeyIdeasCard ideaCount={countKeyIdeas(completions.keys())} />
        </div>
        <p className="mt-8 text-center text-sm text-ink-faint">
          More civilizations are added as content packs — Rome, Egypt, Byzantium, Han China, Persia,
          and Greece are just the beginning.
        </p>
      </div>
    )
  }

  return (
    <div>
      {/* Compact hero banner for the active civilization — tap to open its intro. */}
      <Link
        to={`/civ/${activeCiv.id}`}
        className="relative mb-5 block overflow-hidden rounded-2xl shadow-card"
      >
        <img
          src={heroImageUrl(activeCiv)}
          alt={`${activeCiv.name} — ${activeCiv.tagline}`}
          className="hero-img aspect-[16/9] w-full object-cover sm:aspect-[21/9]"
        />
        <span
          className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent"
          aria-hidden="true"
        />
        <span className="absolute bottom-0 left-0 right-0 block px-5 pb-4">
          <span className="block text-xs font-semibold uppercase tracking-widest text-gold-light">
            {activeCiv.spanLabel}
          </span>
          <span className="block font-serif text-4xl font-bold text-white">{activeCiv.name}</span>
        </span>
      </Link>

      {/* Dedicated civilization switcher — the active one is ringed in gold. */}
      <section aria-label="Switch civilization" className="mb-6">
        <h2 className="mb-2 text-xs font-semibold uppercase tracking-widest text-ink-faint">
          Switch civilization
        </h2>
        <div className="scrollbar-none flex gap-3 overflow-x-auto pb-1">
          {packs.map((civ) => {
            const isActive = civ.id === activeCiv.id
            return (
              <button
                key={civ.id}
                type="button"
                onClick={() => setActiveCiv(civ.id)}
                aria-current={isActive ? 'true' : undefined}
                className="flex w-20 shrink-0 flex-col items-center gap-1.5"
              >
                <img
                  src={mascotImageUrl(civ)}
                  alt={`${civ.mascot.name}, your guide to ${civ.name}`}
                  loading="lazy"
                  className={`h-14 w-14 rounded-full object-cover ${
                    isActive
                      ? 'ring-2 ring-gold ring-offset-2 ring-offset-parchment'
                      : 'ring-2 ring-parchment-line'
                  }`}
                />
                <span
                  className={`text-center text-xs leading-tight ${
                    isActive ? 'font-bold text-ink' : 'font-medium text-ink-soft'
                  }`}
                >
                  {civ.name}
                </span>
              </button>
            )
          })}
        </div>
      </section>

      <StreakChip completions={completions} />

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

      <GrowingPath civ={activeCiv} completions={completions} />

      <KeyIdeasCard ideaCount={countKeyIdeas(completions.keys())} />
    </div>
  )
}
