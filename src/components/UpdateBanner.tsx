import { dismissUpdateBanner, refreshToUpdate, useUpdateBannerVisible } from '../lib/updatePrompt'

/**
 * Update banner — a quiet, dismissible "a new version is ready" prompt.
 *
 * Placement: Layout mounts it in-flow at the top of the content column
 * (inside <main>, above the page content), never fixed or floating. It
 * pushes content down instead of overlaying it, so it can never cover the
 * mobile pill nav, the lesson controls, or an answer button — and because
 * it sits at the top of the page it never appears over a lesson mid-flow.
 * The text deliberately avoids urgency: the user refreshes when ready,
 * including finishing a lesson first.
 */
export default function UpdateBanner() {
  const visible = useUpdateBannerVisible()
  if (!visible) return null

  return (
    <div
      role="status"
      className="mb-4 flex items-center gap-3 rounded-xl border border-gold/50 bg-parchment-card px-4 py-3 shadow-card"
    >
      <p className="min-w-0 flex-1 text-sm leading-snug text-ink">
        A new version of Historia is ready — tap to refresh when you&rsquo;re ready.
      </p>
      <button
        type="button"
        onClick={() => void refreshToUpdate()}
        className="shrink-0 rounded-full bg-gold px-3 py-1.5 text-sm font-semibold text-white shadow-sm hover:brightness-110"
      >
        Refresh
      </button>
      <button
        type="button"
        onClick={dismissUpdateBanner}
        aria-label="Dismiss update notice"
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-lg leading-none text-ink-faint hover:bg-parchment-deep hover:text-ink"
      >
        ×
      </button>
    </div>
  )
}
