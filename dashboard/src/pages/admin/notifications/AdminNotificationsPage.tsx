import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { adminService } from '@/services/admin.service'
import type { Notification } from '@/services/admin.service'
import Pagination from '@/components/admin/Pagination'
import { getErrorMessage } from '@/lib/error'
import { btnType, labelType } from '@/lib/ui'
import ListError from '@/components/admin/ListError'

const cardStyle: React.CSSProperties = { background: 'white', borderRadius: 'var(--radius-lg)', boxShadow: 'var(--shadow-sm)', overflow: 'hidden', marginBottom: '1.5rem' }
const inputStyle: React.CSSProperties = { width: '100%', padding: '0.625rem 0.75rem', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)', fontSize: '0.9375rem', outline: 'none', fontFamily: 'var(--font-body)', boxSizing: 'border-box', background: 'white', minHeight: '2.75rem' }
const labelStyle: React.CSSProperties = { fontSize: '0.8125rem', fontWeight: 600, color: 'var(--color-text)', marginBottom: '0.375rem', display: 'block', ...labelType }
const btnSmall: React.CSSProperties = { background: 'transparent', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)', padding: '0.5rem 0.75rem', fontSize: '0.8125rem', cursor: 'pointer', fontFamily: 'var(--font-body)', color: 'var(--color-text)', minHeight: '2.75rem', ...btnType }
const thStyle: React.CSSProperties = { padding: '0.75rem 1rem', background: 'var(--color-surface-raised)', textAlign: 'left', fontSize: '0.75rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap' }
const tdStyle: React.CSSProperties = { padding: '0.75rem 1rem', borderBottom: '1px solid var(--color-border)', fontSize: '0.9375rem', verticalAlign: 'middle' }

const LIMIT = 20

const STATUS: Record<string, { bg: string; color: string; label: string }> = {
  queued: { bg: 'var(--color-marigold-bg)', color: 'var(--color-marigold-text)', label: 'Queued' },
  sent: { bg: 'var(--color-success-bg)', color: 'var(--color-success)', label: 'Sent' },
  failed: { bg: 'var(--color-error-bg)', color: 'var(--color-error)', label: 'Failed' },
}

const TYPE_LABELS: Record<string, string> = {
  order_confirmed: 'Order confirmed',
  dispatched: 'Dispatched',
  delivered: 'Delivered',
  abandoned_cart: 'Abandoned cart',
  exchange_update: 'Exchange update',
  order_cancelled: 'Order cancelled',
  order_status_update: 'Order status update',
}

/**
 * The outbound notification queue.
 *
 * The backend now really sends these: `NotificationDispatcher` drains the queue
 * on a timer, emails go out over SMTP, and WhatsApp goes out once credentials
 * exist. Rows move themselves from queued to sent or failed.
 *
 * ⚠️ The two buttons are still a manual **override**, not a trigger — they mark
 * an outcome without sending. They earn their place for the WhatsApp backlog:
 * until Meta approves the templates those rows sit queued, and staff who
 * messaged a customer by hand need a way to say so.
 *
 * ⚠️ A failed row shows `lastError` verbatim. Do not hide it behind a generic
 * "Failed" — the whole point is that staff can tell an unapproved WhatsApp
 * template apart from a bounced address apart from a mail server outage.
 */
export default function AdminNotificationsPage() {
  const qc = useQueryClient()
  const [status, setStatus] = useState('')
  const [channel, setChannel] = useState('')
  const [page, setPage] = useState(1)
  const [error, setError] = useState('')

  const { data, isLoading, isError, error: loadError, refetch } = useQuery({
    queryKey: ['admin', 'notifications', status, channel, page],
    queryFn: () => adminService.notifications.getAll({
      page, limit: LIMIT,
      ...(status ? { status } : {}),
      ...(channel ? { channel } : {}),
    }),
    placeholderData: (prev) => prev,
  })

  const items = data?.items ?? []
  const total = data?.total ?? 0
  const totalPages = data?.totalPages ?? 1

  const markMut = useMutation({
    mutationFn: ({ id, outcome }: { id: string; outcome: 'sent' | 'failed' | 'retry' }) =>
      outcome === 'sent' ? adminService.notifications.markSent(id)
        : outcome === 'failed' ? adminService.notifications.markFailed(id)
          : adminService.notifications.retry(id),
    onSuccess: () => { setError(''); qc.invalidateQueries({ queryKey: ['admin', 'notifications'] }) },
    onError: (e: unknown) => setError(getErrorMessage(e)),
  })

  return (
    <div className="admin-page">
      <style>{`
        .nt-filters { display: grid; grid-template-columns: 13rem 13rem auto; gap: 1rem; align-items: end; justify-content: start; }
        @media (max-width: 767px) { .nt-filters { grid-template-columns: 1fr; max-width: none; } }
      `}</style>

      <div className="admin-page-header">
        <div>
          <h1 style={{ fontFamily: 'var(--font-heading)', fontSize: '1.75rem', fontWeight: 400, color: 'var(--color-text)', margin: 0 }}>Notifications</h1>
          <p style={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)', margin: '0.25rem 0 0', maxWidth: '60ch' }}>
            Messages the shop sends automatically. Email goes out over SMTP; WhatsApp waits until
            its credentials and approved templates are in place. Marking one sent or failed is a
            manual override for a message handled outside the system. Retry puts a failed
            message back on the queue once the cause (mail settings, a wrong address) is fixed.
          </p>
        </div>
      </div>

      <div style={{ ...cardStyle, padding: '1.25rem', marginBottom: '1.25rem' }}>
        <div className="nt-filters">
          <div>
            <label style={labelStyle}>Status</label>
            <select style={inputStyle} value={status} onChange={(e) => { setStatus(e.target.value); setPage(1) }}>
              <option value="">All statuses</option>
              <option value="queued">Queued</option>
              <option value="sent">Sent</option>
              <option value="failed">Failed</option>
            </select>
          </div>
          <div>
            <label style={labelStyle}>Channel</label>
            <select style={inputStyle} value={channel} onChange={(e) => { setChannel(e.target.value); setPage(1) }}>
              <option value="">All channels</option>
              <option value="email">Email</option>
              <option value="whatsapp">WhatsApp</option>
            </select>
          </div>
          {(status || channel) && (
            <button type="button" style={btnSmall} onClick={() => { setStatus(''); setChannel(''); setPage(1) }}>
              Clear
            </button>
          )}
        </div>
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
          <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--color-text-secondary)' }}>Loading notifications...</div>
        ) : items.length === 0 ? (
          <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--color-text-secondary)' }}>
            {status || channel ? 'Nothing matches those filters.' : 'The queue is empty.'}
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  <th style={thStyle}>Message</th>
                  <th style={thStyle}>To</th>
                  <th style={thStyle}>Channel</th>
                  <th style={thStyle}>Status</th>
                  <th style={thStyle}>Queued</th>
                  <th style={thStyle}></th>
                </tr>
              </thead>
              <tbody>
                {items.map((n: Notification) => {
                  const st = STATUS[n.status] ?? STATUS.queued
                  return (
                    <tr key={n.id}>
                      <td style={{ ...tdStyle, fontWeight: 600 }}>
                        {TYPE_LABELS[n.type] ?? n.type}
                        {n.orderId && n.orderNumber && (
                          <div style={{ fontWeight: 400, fontSize: '0.8125rem' }}>
                            <Link to={`/admin/orders/${n.orderId}`} style={{ color: 'var(--color-primary)' }}>{n.orderNumber}</Link>
                          </div>
                        )}
                      </td>
                      <td style={{ ...tdStyle, fontSize: '0.875rem', color: 'var(--color-text-secondary)', wordBreak: 'break-all' }}>
                        {/* The snapshot, not the account's current address — that is what was
                            actually written to, and for a guest order there is no account. */}
                        {n.recipient ?? n.user?.email ?? <span style={{ color: 'var(--color-text-muted)' }}>—</span>}
                      </td>
                      <td style={{ ...tdStyle, fontSize: '0.875rem' }}>{n.channel}</td>
                      <td style={tdStyle}>
                        <span style={{ fontSize: '0.75rem', fontWeight: 600, padding: '0.125rem 0.5rem', borderRadius: '999px', background: st.bg, color: st.color }}>
                          {st.label}
                        </span>
                        {n.attempts > 1 && (
                          <span style={{ marginLeft: '0.375rem', fontSize: '0.6875rem', color: 'var(--color-text-muted)' }}>
                            {n.attempts} tries
                          </span>
                        )}
                        {n.lastError && (
                          <div
                            title={n.lastError}
                            style={{ marginTop: '0.25rem', fontSize: '0.75rem', color: 'var(--color-error)', maxWidth: '24rem', wordBreak: 'break-word' }}
                          >
                            {n.lastError}
                          </div>
                        )}
                      </td>
                      <td style={{ ...tdStyle, fontSize: '0.8125rem', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap' }}>
                        {new Date(n.createdAt).toLocaleString('en-IN')}
                      </td>
                      <td style={tdStyle}>
                        {n.status === 'queued' ? (
                          <div style={{ display: 'flex', gap: '0.5rem' }}>
                            <button style={btnSmall} disabled={markMut.isPending} onClick={() => markMut.mutate({ id: n.id, outcome: 'sent' })}>
                              Mark sent
                            </button>
                            <button style={btnSmall} disabled={markMut.isPending} onClick={() => markMut.mutate({ id: n.id, outcome: 'failed' })}>
                              Mark failed
                            </button>
                          </div>
                        ) : n.status === 'failed' ? (
                          <button style={btnSmall} disabled={markMut.isPending} onClick={() => markMut.mutate({ id: n.id, outcome: 'retry' })}>
                            Retry
                          </button>
                        ) : (
                          <span style={{ fontSize: '0.8125rem', color: 'var(--color-text-muted)' }}>
                            {n.sentAt ? new Date(n.sentAt).toLocaleString('en-IN') : '—'}
                          </span>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Pagination page={page} totalPages={totalPages} total={total} limit={LIMIT} onPageChange={setPage} />
    </div>
  )
}
