import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { adminService } from '@/services/admin.service'
import type { Shipment } from '@/services/admin.service'
import Pagination from '@/components/admin/Pagination'
import { getErrorMessage } from '@/lib/error'
import { btnType, labelType } from '@/lib/ui'
import { DocumentActions } from '@/components/admin/DocumentActions'
import ListError from '@/components/admin/ListError'
import { capInput } from '@/lib/capitalize'

const cardStyle: React.CSSProperties = { background: 'white', borderRadius: 'var(--radius-lg)', boxShadow: 'var(--shadow-sm)', overflow: 'hidden', marginBottom: '1.5rem' }
const inputStyle: React.CSSProperties = { width: '100%', padding: '0.625rem 0.75rem', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)', fontSize: '0.9375rem', outline: 'none', fontFamily: 'var(--font-body)', boxSizing: 'border-box', background: 'white', minHeight: '2.75rem' }
const labelStyle: React.CSSProperties = { fontSize: '0.8125rem', fontWeight: 600, color: 'var(--color-text)', marginBottom: '0.375rem', display: 'block', ...labelType }
const btnPrimary: React.CSSProperties = { background: 'var(--color-primary)', color: 'white', padding: '0.625rem 1.25rem', borderRadius: 'var(--radius-md)', fontWeight: 600, border: 'none', cursor: 'pointer', fontSize: '0.9375rem', fontFamily: 'var(--font-body)', minHeight: '2.75rem', ...btnType }
const btnSmall: React.CSSProperties = { background: 'transparent', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)', padding: '0.5rem 0.75rem', fontSize: '0.8125rem', cursor: 'pointer', fontFamily: 'var(--font-body)', color: 'var(--color-text)', minHeight: '2.75rem', ...btnType }
const thStyle: React.CSSProperties = { padding: '0.75rem 1rem', background: 'var(--color-surface-raised)', textAlign: 'left', fontSize: '0.75rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap' }
const tdStyle: React.CSSProperties = { padding: '0.75rem 1rem', borderBottom: '1px solid var(--color-border)', fontSize: '0.9375rem', verticalAlign: 'middle' }
const overlayStyle: React.CSSProperties = { position: 'fixed', inset: 0, background: 'rgb(26 23 20 / 0.45)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }
const modalStyle: React.CSSProperties = { background: 'white', borderRadius: 'var(--radius-lg)', boxShadow: 'var(--shadow-xl)', width: '100%', maxWidth: '480px', maxHeight: '92vh', overflowY: 'auto' }

const LIMIT = 20

const STATUS: Record<string, { bg: string; color: string; label: string }> = {
  booked: { bg: 'var(--color-marigold-bg)', color: 'var(--color-marigold-text)', label: 'Booked' },
  in_transit: { bg: 'var(--color-indigo-bg)', color: 'var(--color-indigo)', label: 'In transit' },
  delivered: { bg: 'var(--color-success-bg)', color: 'var(--color-success)', label: 'Delivered' },
  failed: { bg: 'var(--color-error-bg)', color: 'var(--color-error)', label: 'Failed' },
}

/**
 * Shipments across every order.
 *
 * ⚠️ There was no admin list endpoint at all before this — shipments could only
 * be read one order at a time, so staff had no way to see what was in transit
 * without opening orders one by one. `GET /shipments/admin/all` was added for
 * this page.
 *
 * Creating a shipment needs an order id, which is why the button lives on the
 * order detail page rather than here; this page is for tracking what already
 * exists.
 */
export default function AdminShipmentsPage() {
  const qc = useQueryClient()
  const [status, setStatus] = useState('')
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [editing, setEditing] = useState<Shipment | null>(null)
  const [draftStatus, setDraftStatus] = useState('')
  const [tracking, setTracking] = useState('')
  const [note, setNote] = useState('')
  const [formError, setFormError] = useState('')

  const { data, isLoading, isError, error: loadError, refetch } = useQuery({
    queryKey: ['admin', 'shipments', status, search, page],
    queryFn: () => adminService.shipments.getAll({
      page, limit: LIMIT,
      ...(status ? { status } : {}),
      ...(search ? { search } : {}),
    }),
    placeholderData: (prev) => prev,
  })

  const items = data?.items ?? []
  const total = data?.total ?? 0
  const totalPages = data?.totalPages ?? 1

  const updateMut = useMutation({
    mutationFn: () => adminService.shipments.update(editing!.id, {
      status: draftStatus,
      // Only send a tracking number when there is one — an empty string would
      // wipe a number that is already recorded
      ...(tracking.trim() ? { trackingNumber: tracking.trim() } : {}),
      // A status change or a note becomes a checkpoint on the customer's
      // tracking page; "In transit" / "Delivered" also move the order on.
      ...(note.trim() ? { note: note.trim() } : {}),
    }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'shipments'] })
      qc.invalidateQueries({ queryKey: ['admin', 'orders'] })
      if (editing) {
        qc.invalidateQueries({ queryKey: ['admin', 'order', editing.orderId] })
        qc.invalidateQueries({ queryKey: ['admin', 'order-shipments', editing.orderId] })
      }
      setEditing(null)
    },
    onError: (e: unknown) => setFormError(getErrorMessage(e)),
  })

  function openEdit(s: Shipment) {
    setEditing(s)
    setDraftStatus(s.status)
    setTracking(s.trackingNumber ?? '')
    setNote('')
    setFormError('')
  }

  function handleSearch(e: FormEvent) {
    e.preventDefault()
    setSearch(searchInput.trim())
    setPage(1)
  }

  return (
    <div className="admin-page">
      <style>{`
        .sh-filters { display: grid; grid-template-columns: 2fr 1fr auto; gap: 1rem; align-items: end; }
        @media (max-width: 767px) { .sh-filters { grid-template-columns: 1fr; } }
      `}</style>

      <div className="admin-page-header">
        <div>
          <h1 style={{ fontFamily: 'var(--font-heading)', fontSize: '1.75rem', fontWeight: 400, color: 'var(--color-text)', margin: 0 }}>Shipments</h1>
          <p style={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)', margin: '0.25rem 0 0' }}>
            {total} shipment{total === 1 ? '' : 's'}. Book a new one from the order it belongs to.
          </p>
        </div>
      </div>

      <div style={{ ...cardStyle, padding: '1.25rem', marginBottom: '1.25rem' }}>
        <form onSubmit={handleSearch} className="sh-filters">
          <div>
            <label style={labelStyle}>Search</label>
            <input style={inputStyle} value={searchInput} onChange={(e) => setSearchInput(e.target.value)} placeholder="Order number or tracking number" />
          </div>
          <div>
            <label style={labelStyle}>Status</label>
            <select style={inputStyle} value={status} onChange={(e) => { setStatus(e.target.value); setPage(1) }}>
              <option value="">All statuses</option>
              <option value="booked">Booked</option>
              <option value="in_transit">In transit</option>
              <option value="delivered">Delivered</option>
              <option value="failed">Failed</option>
            </select>
          </div>
          <button type="submit" style={btnPrimary}>Search</button>
        </form>
      </div>

      <div style={cardStyle}>
        {isError ? (
          <ListError error={loadError} onRetry={() => void refetch()} />
        ) : isLoading ? (
          <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--color-text-secondary)' }}>Loading shipments...</div>
        ) : items.length === 0 ? (
          <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--color-text-secondary)' }}>
            {status || search ? 'Nothing matches those filters.' : 'No shipments yet.'}
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  <th style={thStyle}>Order</th>
                  <th style={thStyle}>Courier</th>
                  <th style={thStyle}>Tracking</th>
                  <th style={thStyle}>Status</th>
                  <th style={thStyle}>Booked</th>
                  <th style={thStyle}></th>
                </tr>
              </thead>
              <tbody>
                {items.map((s: Shipment) => {
                  const st = STATUS[s.status] ?? STATUS.booked
                  return (
                    <tr key={s.id}>
                      <td style={tdStyle}>
                        <Link to={`/admin/orders/${s.orderId}`} style={{ color: 'var(--color-primary)', fontWeight: 600 }}>
                          {s.order?.orderNumber ?? 'View order'}
                        </Link>
                      </td>
                      <td style={{ ...tdStyle, fontSize: '0.875rem' }}>
                        {s.courier ?? <span style={{ color: 'var(--color-text-muted)' }}>—</span>}
                      </td>
                      <td style={{ ...tdStyle, fontSize: '0.875rem' }}>
                        {s.trackingNumber ?? <span style={{ color: 'var(--color-text-muted)' }}>—</span>}
                      </td>
                      <td style={tdStyle}>
                        <span style={{ fontSize: '0.75rem', fontWeight: 600, padding: '0.125rem 0.5rem', borderRadius: '999px', background: st.bg, color: st.color }}>
                          {st.label}
                        </span>
                      </td>
                      <td style={{ ...tdStyle, fontSize: '0.8125rem', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap' }}>
                        {new Date(s.createdAt).toLocaleDateString('en-IN')}
                      </td>
                      <td style={tdStyle}>
                        <div style={{ display: 'flex', gap: '0.5rem' }}>
                          <button style={btnSmall} onClick={() => openEdit(s)}>Update</button>
                          <DocumentActions label="Label" url={`/shipments/admin/${s.id}/label`} filename={`label-${s.order?.orderNumber ?? s.id}`} paper="label" compact />
                        </div>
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

      {editing && (
        <div style={overlayStyle} onClick={() => setEditing(null)}>
          <div style={modalStyle} onClick={(e) => e.stopPropagation()}>
            <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid var(--color-border)' }}>
              <h3 style={{ fontFamily: 'var(--font-heading)', fontSize: '1.25rem', fontWeight: 400, margin: 0 }}>Update shipment</h3>
              <p style={{ fontSize: '0.8125rem', color: 'var(--color-text-secondary)', margin: '0.25rem 0 0' }}>
                {editing.order?.orderNumber ?? editing.orderId}
              </p>
            </div>
            <div style={{ padding: '1.5rem' }}>
              {formError && (
                <div style={{ marginBottom: '1rem', padding: '0.75rem', borderRadius: 'var(--radius-md)', background: 'var(--color-error-bg)', color: 'var(--color-error)', fontSize: '0.875rem' }}>{formError}</div>
              )}
              <div style={{ marginBottom: '1.25rem' }}>
                <label style={labelStyle}>Status</label>
                <select style={inputStyle} value={draftStatus} onChange={(e) => setDraftStatus(e.target.value)}>
                  <option value="booked">Booked</option>
                  <option value="in_transit">In transit</option>
                  <option value="delivered">Delivered</option>
                  <option value="failed">Failed</option>
                </select>
              </div>
              <div style={{ marginBottom: '1.5rem' }}>
                <label style={labelStyle}>Tracking number</label>
                <input style={inputStyle} value={tracking} onChange={(e) => setTracking(e.target.value)} placeholder="Courier tracking number" />
              </div>
              <div style={{ marginBottom: '1.5rem' }}>
                <label style={labelStyle}>Update for the customer (optional)</label>
                <input style={inputStyle} value={note} maxLength={300} onChange={(e) => setNote(capInput(e, 'first'))} placeholder="e.g. Reached Jodhpur hub" />
                <p style={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)', margin: '0.375rem 0 0' }}>
                  "In transit" marks the order dispatched and "Delivered" marks it delivered; the customer is told once.
                </p>
              </div>
              <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
                <button style={btnSmall} onClick={() => setEditing(null)}>Cancel</button>
                <button
                  style={{ ...btnPrimary, opacity: updateMut.isPending ? 0.6 : 1 }}
                  disabled={updateMut.isPending}
                  onClick={() => { setFormError(''); updateMut.mutate() }}
                >
                  {updateMut.isPending ? 'Saving...' : 'Save'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
