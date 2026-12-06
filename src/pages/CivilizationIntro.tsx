import { Link, useParams } from 'react-router-dom'
import Mascot from '../components/Mascot'
import { getCivilization, heroImageUrl, lessonCount, usePacks } from '../lib/content'
import { splitSentences } from '../lib/reading'
import { formatSpan } from '../lib/types'
import { useCompletions } from '../lib/useProgress'

/**
 * Civilization intro — the arrival screen. Tapping a civilization on Home
 * lands here first: full-bleed hero art, the opening line, a visual era
 * timeline, and a single "Begin the journey" button into the path.
 */
export default function CivilizationIntro() {
  const { civId } = useParams()
  const { loading } = usePacks()
  const civ = civId ? getCivilization(civId) : undefined
  const { completions } = useCompletions()

  if (!civ) {
    if (loading) {
      return <p className="text-lg text-ink-soft">Loading that civilization…</p>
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

  const total = lessonCount(civ)
  const done = civ.eras.reduce((n, e) => n + e.lessons.filter((l) => completions.has(l.id)).length, 0)
  const pct = total === 0 ? 0 : Math.round((done / total) * 100)

  return (
    <div>
      <Link to="/" className="text-sm font-medium text-ink-soft hover:text-rust">
        ← All civilizations
      </Link>

      <div className="mt-3 overflow-hidden rounded-2xl shadow-card">
        <img
          src={heroImageUrl(civ)}
          alt={`${civ.name} — ${civ.tagline}`}
          className="hero-img aspect-[16/9] w-full object-cover sm:aspect-[21/9]"
        />
      </div>

      <header className="mt-5">
        <p className="text-xs font-semibold uppercase tracking-widest text-ink-faint">{civ.spanLabel}</p>
        <h1 className="mt-1 font-serif text-5xl font-bold leading-none text-ink">{civ.name}</h1>
        <Mascot civ={civ} size="large" speech={civ.mascot.greeting} className="mt-4" />
        {/* The intro as short stacked lines, not one block — the mascot
            greeting above is the opener, these are the story in breaths. */}
        <div className="mt-4 space-y-3">
          {splitSentences(civ.intro).map((sentence, i) => (
            <p key={i} className="font-serif text-lg leading-relaxed text-ink-soft">
              {sentence}
            </p>
          ))}
        </div>
      </header>

      <section className="mt-8">
        <h2 className="font-serif text-xl font-bold text-ink">The journey ahead</h2>
        <div className="relative mt-4">
          <div className="absolute inset-x-0 top-[5px] h-0.5 bg-parchment-line" aria-hidden="true" />
          <ol className="relative flex gap-4 overflow-x-auto pb-2">
            {civ.eras.map((era) => (
              <li key={era.id} className="min-w-[8.5rem] flex-1">
                <span
                  className="block h-[11px] w-[11px] rounded-full border-2 border-parchment-card"
                  style={{ backgroundColor: civ.color }}
                />
                <p className="mt-2 font-serif text-sm font-bold leading-tight text-ink">{era.title}</p>
                <p className="text-xs text-ink-faint">{formatSpan(era.startYear, era.endYear)}</p>
                <p className="text-xs text-ink-faint">
                  {era.lessons.length === 0
                    ? 'Coming soon'
                    : `${era.lessons.length} lesson${era.lessons.length === 1 ? '' : 's'}`}
                </p>
              </li>
            ))}
          </ol>
        </div>
        <div className="mt-4">
          <Link
            to={`/civ/${civ.id}/timeline`}
            className="text-sm font-medium text-rust hover:text-rust-dark"
          >
            View the full timeline →
          </Link>
        </div>
      </section>

      <div className="mt-6">
        <div className="h-2 w-full overflow-hidden rounded-full bg-parchment-deep">
          <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: civ.color }} />
        </div>
        <p className="mt-1 text-sm text-ink-soft">
          {total === 0 ? 'Content in progress' : `${done} of ${total} lessons complete`}
        </p>
      </div>

      <Link to={`/civ/${civ.id}/path`} className="btn-primary mt-6 w-full py-4 text-lg">
        Begin the journey →
      </Link>
    </div>
  )
}
