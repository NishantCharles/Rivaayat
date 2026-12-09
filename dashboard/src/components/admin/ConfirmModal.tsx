import { useEffect } from 'react'

interface Props {
  isOpen: boolean
  title?: string
  message: string
  confirmLabel?: string
  /** Shown on the confirm button while the action runs. */
  pendingLabel?: string
  isPending?: boolean
  error?: string
  /** Without it there is nothing to confirm: only the dismiss button shows, labelled `cancelLabel`. */
  onConfirm?: () => void
  onCancel: () => void
  /** `primary` for a safe action offered in place of a destructive one (Archive instead of Delete). */
  tone?: 'danger' | 'primary'
  cancelLabel?: string
}

export default function ConfirmModal({ isOpen, title = 'Confirm', message, confirmLabel = 'Delete', pendingLabel = 'Deleting…', isPending, error, onConfirm, onCancel, tone = 'danger', cancelLabel = 'Cancel' }: Props) {
  useEffect(() => {
    if (!isOpen) return
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape' && !isPending) onCancel() }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [isOpen, isPending, onCancel])

  if (!isOpen) return null

  return (
    <div
      style={{ position: 'fixed', inset: 0, background: 'rgb(26 23 20 / 0.45)', zIndex: 2000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}
      onClick={() => { if (!isPending) onCancel() }}
    >
      <div
        style={{ background: 'white', borderRadius: 'var(--radius-lg)', boxShadow: 'var(--shadow-xl)', width: '100%', maxWidth: '420px', overflow: 'hidden' }}
        onClick={e => e.stopPropagation()}
      >
        <div style={{ padding: '1.5rem 1.5rem 0' }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '1rem' }}>
            <div style={{ width: 40, height: 40, borderRadius: '50%', background: tone === 'primary' ? 'var(--color-surface-raised)' : 'var(--color-error-bg)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              {tone === 'primary' ? (
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#1A1714" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="4" width="18" height="4" />
                  <path d="M5 8v11a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8" />
                  <path d="M10 12h4" />
                </svg>
              ) : (
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#9B3226" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="3 6 5 6 21 6" />
                  <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                  <path d="M10 11v6M14 11v6" />
                  <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
                </svg>
              )}
            </div>
            <div style={{ flex: 1 }}>
              <h3 style={{ margin: '0 0 0.375rem', fontFamily: 'var(--font-heading)', fontSize: '1.0625rem', fontWeight: 400, color: 'var(--color-text)' }}>{title}</h3>
              <p style={{ margin: 0, fontSize: '0.9375rem', color: 'var(--color-text-secondary)', lineHeight: 1.5 }}>{message}</p>
              {error && <p style={{ margin: '0.75rem 0 0', fontSize: '0.875rem', color: 'var(--color-error)', background: 'var(--color-error-bg)', padding: '0.5rem 0.75rem', borderRadius: 'var(--radius-md)' }}>{error}</p>}
            </div>
            <button
              onClick={() => { if (!isPending) onCancel() }}
              style={{ background: 'none', border: 'none', cursor: isPending ? 'not-allowed' : 'pointer', color: 'var(--color-text-muted)', fontSize: '1.25rem', lineHeight: 1, padding: '0.125rem 0.25rem', flexShrink: 0, opacity: isPending ? 0.4 : 1 }}
              aria-label="Close"
            >×</button>
          </div>
        </div>
        <div style={{ padding: '1.25rem 1.5rem', display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
          <button
            onClick={onCancel}
            disabled={isPending}
            style={{ padding: '0.5rem 1.25rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--color-border)', background: 'transparent', cursor: isPending ? 'not-allowed' : 'pointer', fontSize: '0.9375rem', fontWeight: 600, fontFamily: 'var(--font-body)', color: 'var(--color-text)', opacity: isPending ? 0.6 : 1 }}
          >{cancelLabel}</button>
          {onConfirm && (
            <button
              onClick={onConfirm}
              disabled={isPending}
              style={{ padding: '0.5rem 1.25rem', borderRadius: 'var(--radius-md)', border: 'none', background: tone === 'primary' ? 'var(--color-primary)' : 'var(--color-error)', color: 'white', cursor: isPending ? 'not-allowed' : 'pointer', fontSize: '0.9375rem', fontWeight: 600, fontFamily: 'var(--font-body)', opacity: isPending ? 0.7 : 1 }}
            >{isPending ? pendingLabel : confirmLabel}</button>
          )}
        </div>
      </div>
    </div>
  )
}
