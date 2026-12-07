import { useState } from 'react'
import { resetAllProgress } from '../lib/db'
import { useServerMode } from '../lib/api'

export default function About() {
  const [confirming, setConfirming] = useState(false)
  const [resetDone, setResetDone] = useState(false)
  const serverMode = useServerMode()
  const isServer = serverMode === 'server'

  const doReset = async () => {
    await resetAllProgress()
    setResetDone(true)
    setConfirming(false)
  }

  return (
    <div>
      <h1 className="font-serif text-3xl font-bold text-ink">About Historia</h1>

      <div className="card mt-4 px-5 py-6">
        <h2 className="font-serif text-xl font-bold text-ink">What it is</h2>
        <p className="mt-2 leading-relaxed text-ink-soft">
          Historia is a free, open-source history-learning app. It works like a language app&rsquo;s
          path — but instead of moving through a language, you move through a civilization&rsquo;s
          actual history: Rome from kingdom to republic to empire, Egypt from the Old Kingdom
          through the Middle Kingdom to the New, and so on. Each civilization is a path, each era
          is a chapter, and each lesson mixes question styles — multiple choice, putting events in
          order, finding places, matching people to deeds, and hearing names pronounced — so you
          are learning, not just tapping through a quiz.
        </p>
        <h2 className="mt-5 font-serif text-xl font-bold text-ink">How the learning works</h2>
        <p className="mt-2 leading-relaxed text-ink-soft">
          A lesson doesn&rsquo;t count as done until its key ideas are recalled again later. When you
          finish a lesson, its ideas join your review queue: they come back after a day, then
          after a few days, then after weeks. Remembering pushes them further out; forgetting
          brings them back tomorrow. That spaced recall is what turns a fact you met once into
          something you actually know.
        </p>
        <h2 className="mt-5 font-serif text-xl font-bold text-ink">Free and open</h2>
        <p className="mt-2 leading-relaxed text-ink-soft">
          Historia&rsquo;s source code is released under the MIT License — free to use, study, change,
          and share. There are no ads and no tracking.{' '}
          {isServer
            ? 'On this instance you can create an account and sync your progress between devices — through this server, not someone else\u2019s.'
            : 'This demo has no accounts: your progress lives on your own device. Run your own instance and you can create an account there — progress then syncs between your devices through your server, not someone else\u2019s.'}{' '}
          The lesson text is written originally for this project. Images are served from
          Wikimedia Commons under Creative Commons licenses; each image names its source,
          and the Commons file page states its exact license.
        </p>
        <h2 className="mt-5 font-serif text-xl font-bold text-ink">Adding a civilization</h2>
        <p className="mt-2 leading-relaxed text-ink-soft">
          Each civilization is a content pack — a folder with a pack.json (eras, lessons, and
          questions), its art, and a little metadata. Adding a new empire is a content job, not a
          code job: write the pack, check it with the validator, and open a pull request — or drop
          it into your own server&rsquo;s packs folder and the path appears.
        </p>
        <h2 className="mt-5 font-serif text-xl font-bold text-ink">Where it is going</h2>
        <p className="mt-2 leading-relaxed text-ink-soft">
          The plans for more lessons, review features and a world timeline are in the project roadmap.{' '}
          <a
            href="https://github.com/sleuthy-sloth/historia/blob/main/docs/ROADMAP.md"
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-rust underline"
          >
            Read the roadmap
          </a>
          .
        </p>
      </div>

      <div className="card mt-4 px-5 py-6">
        <h2 className="font-serif text-xl font-bold text-ink">Your progress</h2>
        <p className="mt-2 text-sm leading-relaxed text-ink-soft">
          {isServer
            ? 'Progress is stored on this device and, when you\u2019re signed in, synced to your account on this server. Resetting clears all lesson completions and review history here — and on the server, on your next sync.'
            : 'Progress is stored on this device only. Resetting clears all lesson completions and review history.'}
        </p>
        {resetDone ? (
          <p className="mt-3 rounded-xl bg-green-100 px-4 py-3 text-sm font-medium">Progress cleared.</p>
        ) : confirming ? (
          <div className="mt-3 flex gap-2">
            <button type="button" className="btn-primary" onClick={() => void doReset()}>
              Yes, clear everything
            </button>
            <button type="button" className="btn-ghost" onClick={() => setConfirming(false)}>
              Cancel
            </button>
          </div>
        ) : (
          <button type="button" className="btn-ghost mt-3" onClick={() => setConfirming(true)}>
            Reset all progress
          </button>
        )}
        <p className="mt-4 text-xs text-ink-faint">Historia v0.3.0 — paths, guides, and your own server.</p>
      </div>
    </div>
  )
}
