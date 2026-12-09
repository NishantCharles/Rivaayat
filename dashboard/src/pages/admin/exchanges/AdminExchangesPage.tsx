import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { adminService } from '@/services/admin.service'
import type { ExchangeRequest, ExchangeStatus } from '@/services/admin.service'
import Pagination from '@/components/admin/Pagination'
import { getErrorMessage } from '@/lib/error'
import { btnType, labelType } from '@/lib/ui'
import ListError from '@/components/admin/ListError'
import { capInput } from '@/lib/capitalize'

const cardStyle: React.CSSProperties = { background: 'white', borderRadius: 'var(--radius-lg)', boxShadow: 'var(--shadow-sm)', overflow: 'hidden', marginBottom: '1.5rem' }
const btnSmall: React.CSSProperties = { background: 'transparent', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)', padding: '0.5rem 0.75rem', fontSize: '0.8125rem', cursor: 'pointer', fontFamily: 'var(--font-body)', color: 'var(--color-text)', minHeight: '2.75rem', ...btnType }
const btnPrimary: React.CSSProperties = { background: 'var(--color-primary)', color: 'white', border: 'none', borderRadius: 'var(--radius-md)', padding: '0.625rem 1.25rem', cursor: 'pointer', fontFamily: 'var(--font-body)', minHeight: '2.75rem', ...btnType }
const labelStyle: React.CSSProperties = { display: 'block', marginBottom: '0.375rem', ...labelType }
const chipStyle = (on: boolean): React.CSSProperties => ({
  padding: '0.5rem 0.875rem', borderRadius: '999px', fontSize: '0.8125rem', fontWeight: 600, cursor: 'pointer',
  fontFamily: 'var(--font-body)', minHeight: '2.75rem',
  border: `1px solid ${on ? 'var(--color-primary)' : 'var(--color-border)'}`,
  background: on ? 'var(--color-primary)' : 'transparent',
  color: on ? 'white' : 'var(--color-text)',
})

const LIMIT = 20

const STATUS: Record<ExchangeStatus, { bg: string; color: string; label: string }> = {
  pending: { bg: 'var(--color-marigold-bg)', color: 'var(--color-marigold-text)', label: 'Pending' },
  approved: { bg: 'var(--color-success-bg)', color: 'var(--color-success)', label: 'Approved' },
  rejected: { bg: 'var(--color-error-bg)', color: 'var(--color-error)', label: 'Rejected' },
  completed: { bg: 'var(--color-indigo-bg)', color: 'var(--color-indigo)', label: 'Completed' },
}

/** The button for each move, and what the confirmation asks. */
const ACTIONS: Record<Exclude<ExchangeStatus, 'pending'>, { button: string; title: string; hint: string }> = {
  approved: {
    button: 'Approve',
    title: 'Approve this exchange',
    hint: 'Tell the customer what happens next — how to send the piece back, or what will be remade.',
  },
  rejected: {
    button: 'Reject',
    title: 'Reject this exchange',
    hint: 'Explain why. The customer reads this note on their order page and in the email.',
  },
  completed: {
    button: 'Mark completed',
    title: 'Mark the exchange completed',
    hint: 'Optional — e.g. the courier and tracking of the replacement.',
  },
}

const FILTERS: { label: string; value: string }[] = [
  { label: 'Pending', value: 'pending' },
  { label: 'Approved', value: 'approved' },
  { label: 'Rejected', value: 'rejected' },
  { label: 'Completed', value: 'completed' },
  { label: 'All', value: '' },
]

/**
 * Exchange requests raised by customers on delivered orders (M3 exchange-only
 * policy — there is never a refund here, FR-10.2).
 *
 * The buttons are the server's `nextStatuses`, so the page can never offer a
 * move the API would refuse. Every decision goes through a dialog with a note
 * for the customer: a bare "Rejected" in someone's inbox reads as a brush-off.
 */
export default function AdminExchangesPage() {
  const qc = useQueryClient()
  const [status, setStatus] = useState('pending')
  const [page, setPage] = useState(1)
  const [error, setError] = useState('')
  const [deciding, setDeciding] = useState<{ request: ExchangeRequest; next: Exclude<ExchangeStatus, 'pending'> } | null>(null)
  const [note, setNote] = useState('')
  const [noteError, setNoteError] = useState('')

  const { data, isLoading, isError, error: loadError, refetch } = useQuery({
    queryKey: ['admin', 'exchanges', status, page],
    queryFn: () => adminService.exchanges.getAll({ page, limit: LIMIT, ...(status ? { status } : {}) }),
    placeholderData: (prev) => prev,
  })

  const items = data?.items ?? []
  const total = data?.total ?? 0
  const totalPages = data?.totalPages ?? 1

  const statusMut = useMutation({
    mutationFn: ({ id, next, adminNote }: { id: string; next: ExchangeStatus; adminNote: string | null }) =>
      adminService.exchanges.setStatus(id, next, adminNote),
    onSuccess: () => {
      setError('')
      setDeciding(null)
      qc.invalidateQueries({ queryKey: ['admin', 'exchanges'] })
      qc.invalidateQueries({ queryKey: ['admin', 'orders'] })
    },
    onError: (e: unknown) => setNoteError(getErrorMessage(e)),
  })

  const open = (request: ExchangeRequest, next: Exclude<ExchangeStatus, 'pending'>) => {
    setDeciding({ request, next })
    // Completing keeps whatever was said at approval; a fresh decision starts blank.
    setNote(next === 'completed' ? (request.adminNote ?? '') : '')
    setNoteError('')
  }

  const submit = () => {
    if (!deciding) return
    const trimmed = note.trim()
    // A rejection without a reason is the one decision that must explain itself.
    if (deciding.next === 'rejected' && trimmed.length < 5) {
      setNoteError('Give the customer a short reason (at least 5 characters).')
      return
    }
    statusMut.mutate({ id: deciding.request.id, next: deciding.next, adminNote: trimmed || null })
  }

  useEffect(() => {
    if (!deciding) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !statusMut.isPending) setDeciding(null) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [deciding, statusMut.isPending])

  return (
    <div className="admin-page">
      <style>{`
        @media (max-width: 767px) {
          .ex-row { flex-direction: column; align-items: stretch !important; }
          .ex-actions { width: 100%; }
          .ex-actions button { flex: 1; }
        }
      `}</style>

      <div className="admin-page-header">
        <div>
          <h1 style={{ fontFamily: 'var(--font-heading)', fontSize: '1.75rem', fontWeight: 400, color: 'var(--color-text)', margin: 0 }}>Exchanges</h1>
          <p style={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)', margin: '0.25rem 0 0' }}>
            Requests customers raised against delivered orders. Rivaayat is exchange-only — no refunds are offered.
            The window and the on/off switch are in <Link to="/admin/settings" style={{ color: 'var(--color-primary)' }}>Settings</Link>.
          </p>
        </div>
      </div>

      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.25rem', flexWrap: 'wrap' }}>
        {FILTERS.map((f) => (
          <button key={f.value} style={chipStyle(status === f.value)} onClick={() => { setStatus(f.value); setPage(1) }}>
            {f.label}
          </button>
        ))}
      </div>

      {error && (
        <div style={{ marginBottom: '1rem', padding: '0.75rem 1rem', borderRadius: 'var(--radius-md)', background: 'var(--color-error-bg)', color: 'var(--color-error)', fontSize: '0.875rem' }}>
          {error}
        </div>
      )}

      <div style={cardStyle}>
        {isError ? (
          <ListError error={loadError} onRetry={() => void refetch()} />
        ) : isLoading ? (
          <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--color-text-secondary)' }}>Loading exchanges...</div>
        ) : items.length === 0 ? (
          <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--color-text-secondary)' }}>
            {status === 'pending' ? 'Nothing waiting for a decision.' : 'No exchange requests here.'}
          </div>
        ) : (
          items.map((x: ExchangeRequest, i) => {
            const st = STATUS[x.status] ?? STATUS.pending
            const detail = [x.isCustom ? 'Made to measure' : x.size && `Size ${x.size}`, x.colour, x.quantity > 1 ? `× ${x.quantity}` : null]
              .filter(Boolean).join(' · ')
            const orderNumber = x.orderNumber ?? x.order?.orderNumber
            return (
              <div
                key={x.id}
                className="ex-row"
                style={{ padding: '1rem 1.25rem', borderTop: i === 0 ? 'none' : '1px solid var(--color-border)', display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '1rem' }}
              >
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.375rem' }}>
                    <span style={{ fontSize: '0.75rem', fontWeight: 600, padding: '0.125rem 0.5rem', borderRadius: '999px', background: st.bg, color: st.color }}>
                      {st.label}
                    </span>
                    {orderNumber && (
                      <Link to={`/admin/orders/${x.orderId}`} style={{ fontSize: '0.8125rem', color: 'var(--color-primary)', fontWeight: 600 }}>
                        {orderNumber}
                      </Link>
                    )}
                    <span style={{ fontSize: '0.8125rem', color: 'var(--color-text-muted)' }}>
                      · {new Date(x.requestedAt).toLocaleDateString('en-IN')}
                      {x.resolvedAt && ` · decided ${new Date(x.resolvedAt).toLocaleDateString('en-IN')}`}
                    </span>
                  </div>
                  <div style={{ fontSize: '0.9375rem', fontWeight: 600, color: 'var(--color-text)' }}>
                    {x.productName ?? 'Item'}
                    {detail && <span style={{ fontWeight: 400, color: 'var(--color-text-secondary)' }}> — {detail}</span>}
                  </div>
                  {x.customer && (x.customer.name || x.customer.email) && (
                    <div style={{ fontSize: '0.8125rem', color: 'var(--color-text-secondary)', marginTop: '0.125rem' }}>
                      {[x.customer.name, x.customer.email, x.customer.phone].filter(Boolean).join(' · ')}
                    </div>
                  )}
                  <div style={{ fontSize: '0.9375rem', marginTop: '0.5rem', whiteSpace: 'pre-wrap' }}>“{x.reason}”</div>
                  {x.adminNote && (
                    <div style={{ fontSize: '0.8125rem', marginTop: '0.5rem', padding: '0.5rem 0.75rem', background: 'var(--color-surface-raised)', borderLeft: '2px solid var(--color-border)', color: 'var(--color-text-secondary)' }}>
                      <span style={labelType}>Note to customer</span>
                      <div style={{ marginTop: '0.25rem', whiteSpace: 'pre-wrap' }}>{x.adminNote}</div>
                    </div>
                  )}
                </div>

                <div className="ex-actions" style={{ display: 'flex', gap: '0.5rem', flexShrink: 0, flexWrap: 'wrap' }}>
                  {(x.nextStatuses ?? []).map((next) => next !== 'pending' && (
                    <button key={next} style={btnSmall} disabled={statusMut.isPending} onClick={() => open(x, next)}>
                      {ACTIONS[next].button}
                    </button>
                  ))}
                </div>
              </div>
            )
          })
        )}
      </div>

      <Pagination page={page} totalPages={totalPages} total={total} limit={LIMIT} onPageChange={setPage} />

      {deciding && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgb(26 23 20 / 0.45)', zIndex: 2000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}
          onClick={() => { if (!statusMut.isPending) setDeciding(null) }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="ex-decide-title"
            style={{ background: 'white', borderRadius: 'var(--radius-lg)', boxShadow: 'var(--shadow-xl)', width: '100%', maxWidth: '480px', padding: '1.5rem' }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id="ex-decide-title" style={{ margin: '0 0 0.25rem', fontFamily: 'var(--font-heading)', fontSize: '1.125rem', fontWeight: 400 }}>
              {ACTIONS[deciding.next].title}
            </h3>
            <p style={{ margin: '0 0 1rem', fontSize: '0.875rem', color: 'var(--color-text-secondary)' }}>
              {deciding.request.productName} · {deciding.request.orderNumber ?? deciding.request.order?.orderNumber}. The customer is emailed about this decision.
            </p>
            <label style={labelStyle} htmlFor="ex-note">
              Note to the customer{deciding.next === 'rejected' ? '' : ' (optional)'}
            </label>
            <textarea
              id="ex-note"
              className="input"
              rows={4}
              maxLength={500}
              value={note}
              onChange={(e) => { setNote(capInput(e, 'first')); setNoteError('') }}
              style={{ width: '100%', resize: 'vertical', fontFamily: 'var(--font-body)' }}
              autoFocus
            />
            <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', marginTop: '0.25rem' }}>{ACTIONS[deciding.next].hint}</div>
            {noteError && (
              <p style={{ margin: '0.75rem 0 0', fontSize: '0.875rem', color: 'var(--color-error)', background: 'var(--color-error-bg)', padding: '0.5rem 0.75rem', borderRadius: 'var(--radius-md)' }}>{noteError}</p>
            )}
            <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end', marginTop: '1.25rem' }}>
              <button style={btnSmall} disabled={statusMut.isPending} onClick={() => setDeciding(null)}>Cancel</button>
              <button style={btnPrimary} disabled={statusMut.isPending} onClick={submit}>
                {statusMut.isPending ? 'Saving…' : ACTIONS[deciding.next].button}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
