import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import '@fontsource/eb-garamond/400.css'
import '@fontsource/eb-garamond/700.css'
import './styles/index.css'
import { registerSW } from 'virtual:pwa-register'
import App from './App'
import { initPacks } from './lib/content'
import { applySettings } from './lib/settings'
import { initSync } from './lib/sync'
import { initUpdatePrompt } from './lib/updatePrompt'

// Apply the saved settings (text size, reduce motion) before first paint.
applySettings()

// Start server detection + pack loading and the account/sync engine.
// Both are non-blocking and fast-failing: with no server (the static
// demo) the app behaves exactly as before — bundled packs, local-only
// progress, no account.
initPacks()
initSync()

// Register the service worker with a prompt: when a new version is
// waiting, the update banner appears instead of the app reloading
// underneath the user. The reload only happens on the banner's Refresh.
initUpdatePrompt(registerSW)

// The router's base is the build's base path: '/historia/' for the GitHub
// Pages demo, '/' for a self-hosted instance. Without it, links escape the
// demo's subpath (e.g. /civ/rome instead of /historia/civ/rome), which
// breaks on refresh or share — the app only worked via in-app navigation.
const basename = import.meta.env.BASE_URL.replace(/\/+$/, '') || '/'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BrowserRouter basename={basename}>
      <App />
    </BrowserRouter>
  </React.StrictMode>,
)
