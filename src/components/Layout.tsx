import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { getDueConcepts } from '../lib/db'

const NAV = [
  { to: '/', label: 'Home', icon: '⌂' },
  { to: '/review', label: 'Review', icon: '↻' },
  { to: '/about', label: 'About', icon: 'ℹ' },
]

function navClass(active: boolean): string {
  return active
    ? 'flex items-center gap-3 rounded-xl bg-rust px-4 py-3 font-semibold text-white'
    : 'flex items-center gap-3 rounded-xl px-4 py-3 font-medium text-ink-soft hover:bg-parchment-deep'
}

export default function Layout() {
  const location = useLocation()
  const [dueCount, setDueCount] = useState(0)

  useEffect(() => {
    let cancelled = false
    void getDueConcepts().then((rows) => {
      if (!cancelled) setDueCount(rows.length)
    })
    return () => {
      cancelled = true
    }
  }, [location.pathname])

  // Start each page at the top so a new route always feels like arriving.
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [location.pathname])

  return (
    <div className="min-h-screen bg-parchment">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col border-r border-parchment-line bg-parchment-card px-4 py-6 lg:flex">
        <Link to="/" className="mb-8 flex items-baseline gap-2 px-2">
          <span className="font-serif text-3xl font-bold text-ink">Historia</span>
          <span className="text-xs font-semibold uppercase tracking-widest text-rust">Learn history</span>
        </Link>
        <nav className="flex flex-col gap-1">
          {NAV.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.to === '/'} className={({ isActive }) => navClass(isActive)}>
              <span aria-hidden="true">{item.icon}</span>
              {item.label}
              {item.to === '/review' && dueCount > 0 && (
                <span className="ml-auto rounded-full bg-gold px-2 py-0.5 text-xs font-bold text-white">
                  {dueCount}
                </span>
              )}
            </NavLink>
          ))}
        </nav>
        <p className="mt-auto px-2 text-xs leading-relaxed text-ink-faint">
          Free &amp; open source (MIT). Walk a civilization&rsquo;s actual history, lesson by lesson.
        </p>
      </aside>

      {/* Mobile header */}
      <header className="sticky top-0 z-10 border-b border-parchment-line bg-parchment/95 px-4 py-3 backdrop-blur lg:hidden">
        <Link to="/" className="flex items-baseline gap-2">
          <span className="font-serif text-2xl font-bold text-ink">Historia</span>
          <span className="text-[11px] font-semibold uppercase tracking-widest text-rust">Learn history</span>
        </Link>
      </header>

      {/* Content — keyed by path so each route fades + slides in. */}
      <main className="mx-auto w-full max-w-2xl px-4 pb-24 pt-6 lg:ml-64 lg:max-w-3xl lg:px-10 lg:pb-12 lg:pt-10 xl:ml-64 xl:max-w-4xl">
        <div key={location.pathname} className="page-enter">
          <Outlet />
        </div>
      </main>

      {/* Mobile bottom nav */}
      <nav className="fixed inset-x-0 bottom-0 z-10 flex border-t border-parchment-line bg-parchment-card pb-[env(safe-area-inset-bottom)] lg:hidden">
        {NAV.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/'}
            className={({ isActive }) =>
              `flex flex-1 flex-col items-center gap-0.5 py-2.5 text-xs font-medium ${
                isActive ? 'text-rust' : 'text-ink-soft'
              }`
            }
          >
            <span className="text-lg leading-none" aria-hidden="true">
              {item.icon}
            </span>
            {item.label}
            {item.to === '/review' && dueCount > 0 && (
              <span className="absolute -mt-1 ml-8 rounded-full bg-gold px-1.5 text-[10px] font-bold text-white">
                {dueCount}
              </span>
            )}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
