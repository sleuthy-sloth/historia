import { Link, useParams } from 'react-router-dom'
import GrowingPath from '../components/GrowingPath'
import Mascot from '../components/Mascot'
import { getCivilization, usePacks } from '../lib/content'
import { useCompletions } from '../lib/useProgress'

/**
 * A civilization's full path (deep-linkable route). The path itself is
 * rendered by GrowingPath — the same component Home uses — so there is one
 * implementation of the growing-path rules.
 */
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
        </div>
      </header>

      <div className="mt-6">
        <GrowingPath civ={civ} completions={completions} />
      </div>
    </div>
  )
}
