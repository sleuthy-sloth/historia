import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { parseProgressSnapshot, serializeProgress } from '../lib/backup'
import { usePacks } from '../lib/content'
import { resetAllProgress, replaceAllProgress } from '../lib/db'
import { updateSettings, useSettings, type TextSize } from '../lib/settings'
import { formatLastSynced, useAccount } from '../lib/sync'

function Toggle({
  checked,
  onChange,
  label,
  hint,
}: {
  checked: boolean
  onChange: (next: boolean) => void
  label: string
  hint?: string
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className="flex w-full items-center justify-between gap-4 py-2 text-left"
    >
      <span>
        <span className="block font-medium text-ink">{label}</span>
        {hint && <span className="block text-sm text-ink-soft">{hint}</span>}
      </span>
      <span
        aria-hidden="true"
        className={`flex h-7 w-12 shrink-0 items-center rounded-full px-1 transition-colors ${
          checked ? 'justify-end bg-leaf' : 'justify-start bg-parchment-deep'
        }`}
      >
        <span className="h-5 w-5 rounded-full bg-white shadow-sm" />
      </span>
    </button>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="card mt-5 px-5 py-5">
      <h2 className="font-serif text-xl font-bold text-ink">{title}</h2>
      <div className="mt-2">{children}</div>
    </section>
  )
}

const SELF_HOSTING_URL = 'https://github.com/sleuthy-sloth/historia/blob/main/docs/SELF_HOSTING.md'

/**
 * Account + cloud sync. Only meaningful on a self-hosted instance: the
 * static demo has no server, so it explains that instead — no dead
 * buttons, no sign-in form that goes nowhere.
 */
function AccountSection() {
  const { mode, loading } = usePacks()
  const account = useAccount()

  if (loading || mode === 'static') {
    return (
      <Section title="Account">
        {loading ? (
          <p className="text-sm leading-relaxed text-ink-soft">Checking whether this is a self-hosted instance…</p>
        ) : (
          <>
            <p className="text-sm leading-relaxed text-ink-soft">
              This is the free demo — progress lives only on this device, and
              there is no account to sign into. On a self-hosted instance you
              can create an account and your progress syncs to your own
              server, so your phone and your desktop stay in step.
            </p>
            <p className="mt-2 text-sm">
              <a
                className="font-medium text-rust underline"
                href={SELF_HOSTING_URL}
                target="_blank"
                rel="noreferrer"
              >
                How to run your own instance →
              </a>
            </p>
          </>
        )}
      </Section>
    )
  }

  if (account.authStatus === 'unknown') {
    return (
      <Section title="Account">
        <p className="text-sm leading-relaxed text-ink-soft">Checking whether you&rsquo;re signed in…</p>
      </Section>
    )
  }

  if (account.user) {
    return (
      <Section title="Account">
        <p className="text-sm leading-relaxed text-ink-soft">
          Signed in as <strong className="text-ink">{account.user.email}</strong> on this instance.
          Your progress syncs to your server — local progress is always kept,
          even if a sync fails.
        </p>
        <p className="mt-2 text-sm text-ink-soft">
          {account.syncStatus === 'syncing'
            ? 'Syncing…'
            : account.syncStatus === 'failed'
              ? 'Sync failed — will retry. Your progress is safe on this device.'
              : formatLastSynced(account.lastSyncAt)}
        </p>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <button
            type="button"
            className="btn-ghost"
            disabled={account.syncStatus === 'syncing'}
            onClick={() => void account.syncNow()}
          >
            Sync now
          </button>
          <button type="button" className="btn-ghost" onClick={() => void account.signOut()}>
            Sign out
          </button>
        </div>
      </Section>
    )
  }

  return (
    <Section title="Account">
      <AccountForms />
    </Section>
  )
}

function AccountForms() {
  const account = useAccount()
  const [tab, setTab] = useState<'signin' | 'signup'>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async () => {
    setError(null)
    if (!email.includes('@')) {
      setError('Enter a valid email address.')
      return
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.')
      return
    }
    if (tab === 'signup' && password !== confirm) {
      setError('The two passwords do not match.')
      return
    }
    setBusy(true)
    try {
      if (tab === 'signup') await account.signUp(email.trim(), password)
      else await account.signIn(email.trim(), password)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <p className="text-sm leading-relaxed text-ink-soft">
        Create an account on this instance to sync your progress to your own
        server. No third party is involved — your data stays on hardware you
        control.
      </p>
      <div className="mt-3 flex gap-2" role="group" aria-label="Sign in or create an account">
        {(['signin', 'signup'] as const).map((t) => (
          <button
            key={t}
            type="button"
            aria-pressed={tab === t}
            onClick={() => {
              setTab(t)
              setError(null)
            }}
            className={`rounded-xl border px-4 py-2 font-medium ${
              tab === t
                ? 'border-rust bg-gold-pale text-rust'
                : 'border-parchment-line bg-parchment-card text-ink-soft'
            }`}
          >
            {t === 'signin' ? 'Sign in' : 'Create account'}
          </button>
        ))}
      </div>
      <div className="mt-3 flex flex-col gap-2">
        <label className="block">
          <span className="text-sm font-medium text-ink">Email</span>
          <input
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1 w-full rounded-xl border border-parchment-line bg-parchment-card px-3 py-2 text-ink"
            placeholder="you@example.com"
          />
        </label>
        <label className="block">
          <span className="text-sm font-medium text-ink">Password</span>
          <input
            type="password"
            autoComplete={tab === 'signin' ? 'current-password' : 'new-password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-1 w-full rounded-xl border border-parchment-line bg-parchment-card px-3 py-2 text-ink"
            placeholder="At least 8 characters"
          />
        </label>
        {tab === 'signup' && (
          <label className="block">
            <span className="text-sm font-medium text-ink">Confirm password</span>
            <input
              type="password"
              autoComplete="new-password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              className="mt-1 w-full rounded-xl border border-parchment-line bg-parchment-card px-3 py-2 text-ink"
              placeholder="Repeat your password"
            />
          </label>
        )}
        {error && <p className="rounded-xl bg-red-100 px-3 py-2 text-sm text-red-800">{error}</p>}
        <button type="button" className="btn-primary mt-1" disabled={busy} onClick={() => void submit()}>
          {busy ? 'Please wait…' : tab === 'signin' ? 'Sign in' : 'Create account'}
        </button>
      </div>
    </div>
  )
}

export default function Settings() {
  const settings = useSettings()
  const { mode } = usePacks()
  const [importStatus, setImportStatus] = useState<string | null>(null)
  const [confirmReset, setConfirmReset] = useState(false)
  const [resetDone, setResetDone] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const handleExport = async () => {
    const snapshot = await serializeProgress()
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `historia-progress-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  const handleImportFile = async (file: File) => {
    setImportStatus(null)
    try {
      const text = await file.text()
      const snapshot = parseProgressSnapshot(text)
      await replaceAllProgress(snapshot.lessons, snapshot.concepts)
      setImportStatus(
        `Imported ${snapshot.lessons.length} lesson${snapshot.lessons.length === 1 ? '' : 's'} and ${snapshot.concepts.length} review item${snapshot.concepts.length === 1 ? '' : 's'}.`,
      )
    } catch {
      setImportStatus('That file does not look like a Historia progress backup — nothing was changed.')
    }
  }

  const handleReset = async () => {
    await resetAllProgress()
    setConfirmReset(false)
    setResetDone(true)
  }

  const setTextSize = (size: TextSize) => updateSettings({ textSize: size })

  return (
    <div>
      <h1 className="font-serif text-3xl font-bold text-ink">Settings</h1>
      <p className="mt-1 leading-relaxed text-ink-soft">
        How Historia looks, sounds, and where your progress lives.
      </p>

      {/* Appearance & behaviour */}
      <Section title="Appearance">
        <div className="py-2">
          <p className="font-medium text-ink">Text size</p>
          <p className="text-sm text-ink-soft">Larger text scales the whole app.</p>
          <div className="mt-2 flex gap-2" role="group" aria-label="Text size">
            {(['comfortable', 'large'] as const).map((size) => (
              <button
                key={size}
                type="button"
                aria-pressed={settings.textSize === size}
                onClick={() => setTextSize(size)}
                className={`rounded-xl border px-4 py-2 font-medium ${
                  settings.textSize === size
                    ? 'border-rust bg-gold-pale text-rust'
                    : 'border-parchment-line bg-parchment-card text-ink-soft'
                }`}
              >
                {size === 'comfortable' ? 'Comfortable' : 'Large'}
              </button>
            ))}
          </div>
        </div>
        <div className="divide-y divide-parchment-line border-t border-parchment-line">
          <Toggle
            checked={settings.reduceMotion}
            onChange={(next) => updateSettings({ reduceMotion: next })}
            label="Reduce motion"
            hint="Switches off the mascot bob, pulses, and page animations."
          />
          <Toggle
            checked={settings.mascotChatter}
            onChange={(next) => updateSettings({ mascotChatter: next })}
            label="Mascot chatter"
            hint="When off, your guides keep their portraits but stop talking."
          />
          <Toggle
            checked={settings.sound}
            onChange={(next) => updateSettings({ sound: next })}
            label="Sound"
            hint="When off, listen steps show the word instead of speaking it."
          />
          <Toggle
            checked={settings.showStreak}
            onChange={(next) => updateSettings({ showStreak: next })}
            label="Day streak"
            hint="Shows how many days in a row you have learned something. Off by default."
          />
        </div>
      </Section>

      {/* Account + sync (server mode) / explainer (static demo) */}
      <AccountSection />

      {/* Your data */}
      <Section title="Your data">
        <p className="text-sm leading-relaxed text-ink-soft">
          {mode === 'server'
            ? 'Progress lives on this device and syncs to your server when you are signed in. Export a backup file any time, or import one to restore progress (for example after switching devices).'
            : 'Progress lives on this device — there is no account and nothing is sent anywhere. Export a backup file any time, or import one to restore progress (for example after switching devices).'}
        </p>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <button type="button" className="btn-ghost" onClick={handleExport}>
            Export progress
          </button>
          <button type="button" className="btn-ghost" onClick={() => fileRef.current?.click()}>
            Import progress
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (file) void handleImportFile(file)
              e.target.value = ''
            }}
          />
        </div>
        {importStatus && <p className="mt-2 rounded-xl bg-parchment-deep px-3 py-2 text-sm">{importStatus}</p>}
        <div className="mt-5 border-t border-parchment-line pt-4">
          {confirmReset ? (
            <div>
              <p className="text-sm font-medium text-ink">
                Erase all lesson progress and review history on this device? This cannot be undone.
                (Your settings stay as they are.)
              </p>
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  className="rounded-xl bg-rust px-4 py-2 font-semibold text-white"
                  onClick={handleReset}
                >
                  Yes, erase everything
                </button>
                <button type="button" className="btn-ghost" onClick={() => setConfirmReset(false)}>
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <button type="button" className="font-medium text-rust underline" onClick={() => setConfirmReset(true)}>
              Reset all progress…
            </button>
          )}
          {resetDone && <p className="mt-2 text-sm text-ink-soft">Progress erased. A fresh start — your guides are ready when you are.</p>}
        </div>
      </Section>

      <p className="mt-6 text-center text-sm text-ink-faint">
        Historia is free &amp; open source (MIT).{' '}
        <Link to="/about" className="font-medium text-rust underline">
          About the app
        </Link>
      </p>
    </div>
  )
}
