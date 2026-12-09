import { useEffect, useState } from 'react'
import { DEMO } from './flag'

const STORE = (import.meta.env.VITE_STOREFRONT_BASE as string | undefined) ?? '/Rivaayat/'
/* How long the ribbon stays open before it folds into a chip. */
const COLLAPSE_AFTER_MS = 8000
const KEY = 'rivaayat-demo-ribbon'

type Ribbon = 'open' | 'collapsed' | 'closed'

/** The public demo's ribbon along the bottom: open, then folded into a small
    chip after a few seconds (click to reopen), or closed for the visit. */
export default function DemoBanner() {
  const [ribbon, setRibbon] = useState<Ribbon>(() => {
    const stored = typeof sessionStorage === 'undefined' ? null : sessionStorage.getItem(KEY)
    return stored === 'closed' || stored === 'collapsed' ? stored : 'open'
  })
  const [held, setHeld] = useState(false)

  useEffect(() => {
    if (!DEMO || ribbon !== 'open' || held) return
    const timer = setTimeout(() => {
      setRibbon('collapsed')
      sessionStorage.setItem(KEY, 'collapsed')
    }, COLLAPSE_AFTER_MS)
    return () => clearTimeout(timer)
  }, [ribbon, held])

  if (!DEMO || ribbon === 'closed') return null

  if (ribbon === 'collapsed') {
    return (
      <button type="button" className="demo-chip" onClick={() => setRibbon('open')} aria-label="Sample data: show the demo notice">
        <span className="demo-chip__dot" aria-hidden="true" />
        Sample data
      </button>
    )
  }

  return (
    <div
      className="demo-ribbon"
      role="note"
      onPointerEnter={() => setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
    >
      <span>
        <strong>Demo on sample data.</strong>{' '}
        <span className="demo-ribbon__more">Nothing reaches a real store; changes reset on reload. </span>
        <a href={STORE}>View the storefront →</a>
      </span>
      <button
        type="button"
        className="demo-ribbon__close"
        aria-label="Close the demo notice"
        onClick={() => { setRibbon('closed'); sessionStorage.setItem(KEY, 'closed') }}
      >
        <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
          <path d="M4 4l8 8M12 4l-8 8" />
        </svg>
      </button>
    </div>
  )
}
