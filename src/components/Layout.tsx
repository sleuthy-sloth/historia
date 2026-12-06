import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { HomeIcon, InfoIcon, ReviewIcon, SettingsIcon } from './icons'
import UpdateBanner from './UpdateBanner'
import { getDueConcepts } from '../lib/db'

const NAV = [
  { to: '/', label: 'Home', Icon: HomeIcon },
  { to: '/review', label: 'Review', Icon: ReviewIcon },
  { to: '/settings', label: 'Settings', Icon: SettingsIcon },
  { to: '/about', label: 'About', Icon: InfoIcon },
]

function sidebarClass(active: boolean): string {
  return active
    ? 'flex items-center gap-3 rounded-xl bg-rust px-4 py-3 font-semibold text-white shadow-sm'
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
            <NavLink key={item.to} to={item.to} end={item.to === '/'} className={({ isActive }) => sidebarClass(isActive)}>
              <item.Icon className="h-5 w-5 shrink-0" />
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
        <div className="flex items-center justify-between">
          <Link to="/" className="flex items-baseline gap-2">
            <span className="font-serif text-2xl font-bold text-ink">Historia</span>
            <span className="text-[11px] font-semibold uppercase tracking-widest text-rust">Learn history</span>
          </Link>
          <Link
            to="/settings"
            aria-label="Settings"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-parchment-line bg-parchment-card text-ink-soft shadow-card hover:text-rust"
          >
            <SettingsIcon className="h-5 w-5" />
          </Link>
        </div>
      </header>

      {/* Content — keyed by path so each route fades + slides in. */}
      <main className="mx-auto w-full max-w-2xl px-4 pb-28 pt-6 lg:ml-64 lg:max-w-3xl lg:px-10 lg:pb-12 lg:pt-10 xl:ml-64 xl:max-w-4xl">
        {/* In-flow, above the page content: it pushes content down instead
            of overlaying anything, so it can never cover the pill nav or
            the lesson controls. */}
        <UpdateBanner />
        <div key={location.pathname} className="page-enter">
          <Outlet />
        </div>
      </main>

      {/* Mobile bottom nav — a floating pill, not a flat bar. */}
      <nav
        className="fixed inset-x-4 z-10 lg:hidden"
        style={{ bottom: 'max(1rem, env(safe-area-inset-bottom))' }}
        aria-label="Main navigation"
      >
        <div className="flex items-center justify-between gap-0.5 rounded-full border border-parchment-line bg-parchment-card/95 px-1.5 py-1.5 shadow-card backdrop-blur">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              aria-label={item.label}
              className={({ isActive }) =>
                `relative flex items-center gap-1 rounded-full px-2 py-2 text-[13px] transition-all ${
                  isActive
                    ? 'bg-gold font-semibold text-white shadow-sm'
                    : 'font-medium text-ink-soft hover:bg-parchment-deep'
                }`
              }
            >
              <item.Icon className="h-[18px] w-[18px] shrink-0" />
              <span className="leading-none">{item.label}</span>
              {item.to === '/review' && dueCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-rust px-1 text-[10px] font-bold text-white">
                  {dueCount}
                </span>
              )}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  )
}
