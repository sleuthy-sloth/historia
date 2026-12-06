// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import UpdateBanner from './UpdateBanner'
import {
  __resetUpdatePromptForTests,
  dismissUpdateBanner,
  notifyUpdateAvailable,
} from '../lib/updatePrompt'

function renderBanner(): string {
  return renderToStaticMarkup(<UpdateBanner />)
}

describe('UpdateBanner', () => {
  beforeEach(() => {
    __resetUpdatePromptForTests()
  })

  it('renders nothing when no update is pending', () => {
    expect(renderBanner()).toBe('')
  })

  it('shows the prompt with Refresh and dismiss when an update is pending', () => {
    notifyUpdateAvailable(async () => {})
    const html = renderBanner()
    expect(html).toContain('A new version of Historia is ready')
    expect(html).toContain('tap to refresh')
    expect(html).toContain('Refresh')
    expect(html).toContain('Dismiss update notice')
    expect(html).toContain('role="status"')
  })

  it('hides after dismissal', () => {
    notifyUpdateAvailable(async () => {})
    expect(renderBanner()).not.toBe('')
    dismissUpdateBanner()
    expect(renderBanner()).toBe('')
  })
})
