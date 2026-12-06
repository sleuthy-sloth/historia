import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import '@fontsource/eb-garamond/400.css'
import '@fontsource/eb-garamond/700.css'
import './styles/index.css'
import App from './App'
import { initPacks } from './lib/content'
import { applySettings } from './lib/settings'
import { initSync } from './lib/sync'

// Apply the saved settings (text size, reduce motion) before first paint.
applySettings()

// Start server detection + pack loading and the account/sync engine.
// Both are non-blocking and fast-failing: with no server (the static
// demo) the app behaves exactly as before — bundled packs, local-only
// progress, no account.
initPacks()
initSync()

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>,
)
