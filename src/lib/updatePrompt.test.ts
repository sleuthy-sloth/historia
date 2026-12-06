// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { RegisterSWOptions } from 'virtual:pwa-register'
import {
  __resetUpdatePromptForTests,
  dismissUpdateBanner,
  initUpdatePrompt,
  isUpdateBannerVisible,
  notifyUpdateAvailable,
  refreshToUpdate,
} from './updatePrompt'

describe('updatePrompt', () => {
  beforeEach(() => {
    __resetUpdatePromptForTests()
  })

  it('starts hidden: no update pending', () => {
    expect(isUpdateBannerVisible()).toBe(false)
  })

  it('onNeedRefresh from a mocked registerSW shows the banner', () => {
    let captured: RegisterSWOptions | undefined
    const updateSW = vi.fn(async () => {})
    const registerSW = vi.fn((options?: RegisterSWOptions) => {
      captured = options
      return updateSW
    })

    initUpdatePrompt(registerSW)
    expect(registerSW).toHaveBeenCalledTimes(1)
    expect(isUpdateBannerVisible()).toBe(false)

    // Simulate the service worker reporting a waiting version.
    captured?.onNeedRefresh?.()
    expect(isUpdateBannerVisible()).toBe(true)
  })

  it('refresh calls the update function returned by registerSW', async () => {
    const updateSW = vi.fn(async () => {})
    let captured: RegisterSWOptions | undefined
    initUpdatePrompt((options?: RegisterSWOptions) => {
      captured = options
      return updateSW
    })
    captured?.onNeedRefresh?.()

    await refreshToUpdate()
    expect(updateSW).toHaveBeenCalledTimes(1)
  })

  it('refresh is a no-op when no update is pending', async () => {
    await refreshToUpdate()
    // No throw, no update function to call.
    expect(isUpdateBannerVisible()).toBe(false)
  })

  it('dismiss hides the banner for the session', () => {
    notifyUpdateAvailable(async () => {})
    expect(isUpdateBannerVisible()).toBe(true)

    dismissUpdateBanner()
    expect(isUpdateBannerVisible()).toBe(false)
  })

  it('a new update re-shows the banner after a dismissal', () => {
    notifyUpdateAvailable(async () => {})
    dismissUpdateBanner()
    expect(isUpdateBannerVisible()).toBe(false)

    // A fresh onNeedRefresh (e.g. next visit, update still pending).
    notifyUpdateAvailable(async () => {})
    expect(isUpdateBannerVisible()).toBe(true)
  })
})
