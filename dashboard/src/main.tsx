import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import 'lenis/dist/lenis.css'
import './index.css'
import App from './App'
import { DEMO } from './demo/flag'
import { DEMO_TOKEN } from './demo/adapter'
import { DEMO_USER } from './demo/seed'
import { useAuthStore } from './store/auth.store'
import type { User } from './types/api.types'

// The demo opens signed in; there are no real accounts behind it.
if (DEMO) useAuthStore.getState().setAuth(DEMO_USER as User, DEMO_TOKEN, DEMO_TOKEN)

if (typeof window !== 'undefined' && 'scrollRestoration' in window.history) {
  window.history.scrollRestoration = 'manual'
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
