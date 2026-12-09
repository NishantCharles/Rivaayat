import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { adminService } from '@/services/admin.service'
import type { CourierRate, ShipmentStatus, ShipmentTimeline } from '@/services/admin.service'
import type { Order } from '@/types/api.types'
import { getErrorMessage } from '@/lib/error'
import { DocumentActions } from '@/components/admin/DocumentActions'
import { statusLabel } from '@/lib/orderStatus'
import { btnType, labelType } from '@/lib/ui'
import { capInput } from '@/lib/capitalize'

const cardStyle: React.CSSProperties = { background: 'white', padding: '1.5rem', borderRadius: 'var(--radius-lg)', boxShadow: 'var(--shadow-sm)', marginBottom: '1.5rem' }
const inputStyle: React.CSSProperties = { width: '100%', padding: '0.625rem 0.75rem', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)', fontSize: '0.9375rem', outline: 'none', fontFamily: 'var(--font-body)', boxSizing: 'border-box', background: 'white', minHeight: '2.75rem' }
const labelStyle: React.CSSProperties = { display: 'block', fontSize: '0.8125rem', fontWeight: 600, color: 'var(--color-text-secondary)', marginBottom: '0.375rem', ...labelType }
const btnPrimary: React.CSSProperties = { background: 'var(--color-primary)', color: 'white', padding: '0.625rem 1.25rem', borderRadius: 'var(--radius-md)', fontWeight: 600, border: 'none', cursor: 'pointer', fontSize: '0.9375rem', fontFamily: 'var(--font-body)', minHeight: '2.75rem', ...btnType }
const btnSmall: React.CSSProperties = { background: 'transparent', border: '1px solid var(--color-border-strong)', borderRadius: 'var(--radius-md)', padding: '0.5rem 0.875rem', fontSize: '0.8125rem', fontWeight: 600, cursor: 'pointer', fontFamily: 'var(--font-body)', color: 'var(--color-text)', minHeight: '2.75rem', ...btnType }
const h2Style: React.CSSProperties = { fontFamily: 'var(--font-heading)', fontSize: '1.125rem', fontWeight: 400, color: 'var(--color-text)', margin: 0 }
const errorBox: React.CSSProperties = { marginTop: '0.75rem', padding: '0.625rem 0.75rem', borderRadius: 'var(--radius-md)', background: 'var(--color-error-bg)', color: 'var(--color-error)', fontSize: '0.875rem' }
const muted: React.CSSProperties = { fontSize: '0.8125rem', color: 'var(--color-text-secondary)' }

const STATUS: Record<ShipmentStatus, { bg: string; color: string; label: string }> = {
  booked: { bg: 'var(--color-marigold-bg)', color: 'var(--color-marigold-text)', label: 'Booked' },
  in_transit: { bg: 'var(--color-indigo-bg)', color: 'var(--color-indigo)', label: 'In transit' },
  delivered: { bg: 'var(--color-success-bg)', color: 'var(--color-success)', label: 'Delivered' },
  failed: { bg: 'var(--color-error-bg)', color: 'var(--color-error)', label: 'Failed' },
}

const when = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''

/** Only http(s) links are rendered — the server enforces it too. */
const safeLink = (url: string | null | undefined) => (url && /^https?:\/\//i.test(url) ? url : null)

/**
 * Dispatch management for one order (M2): record or book a shipment, move it
 * along, print its label and read its checkpoint timeline.
 *
 * Moving a shipment to "In transit" or "Delivered" carries through to the
 * order on the server (forward only) and notifies the customer once — staff do
 * not also need to change the order status by hand.
 */
export default function OrderShipments({ order }: { order: Order }) {
  const qc = useQueryClient()
  const orderId = order.id
  const cancelled = order.status === 'cancelled'

  const { data: shipments = [], isLoading } = useQuery({
    queryKey: ['admin', 'order-shipments', orderId],
    queryFn: () => adminService.shipments.forOrder(orderId),
  })
  const { data: courier } = useQuery({
    queryKey: ['admin', 'courier-info'],
    queryFn: () => adminService.shipments.courier(),
    staleTime: 60_000,
  })

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['admin', 'order-shipments', orderId] })
    qc.invalidateQueries({ queryKey: ['admin', 'order', orderId] })
    qc.invalidateQueries({ queryKey: ['admin', 'shipments'] })
    qc.invalidateQueries({ queryKey: ['admin', 'orders'] })
  }

  // ── New shipment ──
  const [showNew, setShowNew] = useState(false)
  const [draft, setDraft] = useState({ courier: '', trackingNumber: '', trackingUrl: '', labelUrl: '' })
  const [createError, setCreateError] = useState('')
  const createMut = useMutation({
    mutationFn: () => adminService.shipments.create({
      orderId,
      ...(draft.courier.trim() ? { courier: draft.courier.trim() } : {}),
      ...(draft.trackingNumber.trim() ? { trackingNumber: draft.trackingNumber.trim() } : {}),
      ...(draft.trackingUrl.trim() ? { trackingUrl: draft.trackingUrl.trim() } : {}),
      ...(draft.labelUrl.trim() ? { labelUrl: draft.labelUrl.trim() } : {}),
    }),
    onSuccess: () => {
      setShowNew(false)
      setDraft({ courier: '', trackingNumber: '', trackingUrl: '', labelUrl: '' })
      setCreateError('')
      refresh()
    },
    onError: (e: unknown) => setCreateError(getErrorMessage(e)),
  })

  const [bookError, setBookError] = useState('')
  const bookMut = useMutation({
    mutationFn: () => adminService.shipments.book(orderId),
    onSuccess: () => { setBookError(''); refresh() },
    onError: (e: unknown) => setBookError(getErrorMessage(e)),
  })

  // ── Live rates (FR-9.1) ──
  const postalCode = order.addressSnapshot?.postalCode ?? ''
  const [rates, setRates] = useState<CourierRate[] | null>(null)
  const [ratesError, setRatesError] = useState('')
  const ratesMut = useMutation({
    mutationFn: () => adminService.shipments.rates({
      postalCode,
      country: order.addressSnapshot?.country ?? 'India',
      weightKg: Math.max(0.5, order.items.reduce((n, i) => n + i.quantity, 0) * 0.5),
    }),
    onSuccess: (r) => { setRates(r); setRatesError('') },
    onError: (e: unknown) => { setRates(null); setRatesError(getErrorMessage(e)) },
  })

  return (
    <div style={cardStyle}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
        <h2 style={h2Style}>Shipment &amp; tracking</h2>
        {!cancelled && (
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            {courier?.canBook && (
              <button
                style={{ ...btnSmall, opacity: bookMut.isPending ? 0.6 : 1 }}
                disabled={bookMut.isPending}
                onClick={() => bookMut.mutate()}
              >
                {bookMut.isPending ? 'Booking...' : `Book with ${courier.provider}`}
              </button>
            )}
            {!showNew && <button style={btnSmall} onClick={() => setShowNew(true)}>Add shipment</button>}
          </div>
        )}
      </div>

      {courier && !courier.canBook && !cancelled && (
        <p style={{ ...muted, margin: '0 0 1rem' }}>
          {courier.problem
            ? `Courier set-up problem: ${courier.problem} Shipments can still be recorded by hand.`
            : 'Courier: entered by hand. Book the parcel with your courier, then record the courier name and AWB here.'}
        </p>
      )}
      {bookError && <div style={errorBox}>{bookError}</div>}

      {cancelled && (
        <p style={{ ...muted, margin: '0 0 1rem' }}>This order is cancelled, so nothing can be shipped for it.</p>
      )}

      {showNew && (
        <div style={{ border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)', padding: '1rem', marginBottom: '1rem' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.75rem' }}>
            <div>
              <label style={labelStyle}>Courier</label>
              <input style={inputStyle} value={draft.courier} placeholder="e.g. Delhivery" onChange={e => setDraft({ ...draft, courier: capInput(e, 'words') })} />
            </div>
            <div>
              <label style={labelStyle}>AWB / tracking number</label>
              <input style={inputStyle} value={draft.trackingNumber} onChange={e => setDraft({ ...draft, trackingNumber: e.target.value })} />
            </div>
            <div>
              <label style={labelStyle}>Tracking link (optional)</label>
              <input style={inputStyle} value={draft.trackingUrl} placeholder="https://" onChange={e => setDraft({ ...draft, trackingUrl: e.target.value })} />
            </div>
            <div>
              <label style={labelStyle}>Courier label link (optional)</label>
              <input style={inputStyle} value={draft.labelUrl} placeholder="https://" onChange={e => setDraft({ ...draft, labelUrl: e.target.value })} />
            </div>
          </div>
          {createError && <div style={errorBox}>{createError}</div>}
          <div style={{ display: 'flex', gap: '0.5rem', marginTop: '1rem', justifyContent: 'flex-end' }}>
            <button style={btnSmall} onClick={() => { setShowNew(false); setCreateError('') }}>Cancel</button>
            <button
              style={{ ...btnPrimary, opacity: createMut.isPending ? 0.6 : 1 }}
              disabled={createMut.isPending}
              onClick={() => createMut.mutate()}
            >
              {createMut.isPending ? 'Saving...' : 'Save shipment'}
            </button>
          </div>
        </div>
      )}

      {isLoading ? (
        <p style={muted}>Loading shipments...</p>
      ) : shipments.length === 0 ? (
        !cancelled && <p style={muted}>No shipment yet.</p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {shipments.map(s => (
            <ShipmentBlock key={s.id} shipment={s} orderNumber={order.orderNumber} disabled={cancelled} onChanged={refresh} />
          ))}
        </div>
      )}

      {courier?.ratesEnabled && postalCode && !cancelled && (
        <div style={{ marginTop: '1.25rem', borderTop: '1px solid var(--color-border)', paddingTop: '1rem' }}>
          <button style={{ ...btnSmall, opacity: ratesMut.isPending ? 0.6 : 1 }} disabled={ratesMut.isPending} onClick={() => ratesMut.mutate()}>
            {ratesMut.isPending ? 'Asking courier...' : `Courier rates to ${postalCode}`}
          </button>
          {ratesError && <div style={errorBox}>{ratesError}</div>}
          {rates && (
            rates.length === 0
              ? <p style={{ ...muted, marginTop: '0.5rem' }}>The courier quotes nothing for this route; your Shipping Zones apply.</p>
              : (
                <ul style={{ listStyle: 'none', padding: 0, margin: '0.75rem 0 0', fontSize: '0.875rem' }}>
                  {rates.map(r => (
                    <li key={r.serviceCode} style={{ display: 'flex', justifyContent: 'space-between', padding: '0.375rem 0', borderBottom: '1px solid var(--color-border)' }}>
                      <span>{r.serviceName}{r.estimatedDays ? ` · ${r.estimatedDays} days` : ''}</span>
                      <strong>₹ {r.cost.toLocaleString('en-IN')}</strong>
                    </li>
                  ))}
                </ul>
              )
          )}
        </div>
      )}
    </div>
  )
}

function ShipmentBlock({ shipment: s, orderNumber, disabled, onChanged }: {
  shipment: ShipmentTimeline
  orderNumber: string
  disabled: boolean
  onChanged: () => void
}) {
  const st = STATUS[s.status] ?? STATUS.booked
  const [editing, setEditing] = useState(false)
  const [status, setStatus] = useState<ShipmentStatus>(s.status)
  const [note, setNote] = useState('')
  const [location, setLocation] = useState('')
  const [courier, setCourier] = useState(s.courier ?? '')
  const [awb, setAwb] = useState(s.trackingNumber ?? '')
  const [trackingUrl, setTrackingUrl] = useState(s.trackingUrl ?? '')
  const [error, setError] = useState('')

  const open = () => {
    setStatus(s.status); setNote(''); setLocation('')
    setCourier(s.courier ?? ''); setAwb(s.trackingNumber ?? ''); setTrackingUrl(s.trackingUrl ?? '')
    setError(''); setEditing(true)
  }

  const mut = useMutation({
    mutationFn: () => adminService.shipments.update(s.id, {
      ...(status !== s.status ? { status } : {}),
      ...(note.trim() ? { note: note.trim() } : {}),
      ...(location.trim() ? { location: location.trim() } : {}),
      // Sent only when changed, so an untouched field never overwrites a value
      // the courier filled in. An emptied field is sent as '' — that clears it.
      ...(courier !== (s.courier ?? '') ? { courier } : {}),
      ...(awb !== (s.trackingNumber ?? '') ? { trackingNumber: awb } : {}),
      ...(trackingUrl !== (s.trackingUrl ?? '') ? { trackingUrl } : {}),
    }),
    onSuccess: () => { setEditing(false); onChanged() },
    onError: (e: unknown) => setError(getErrorMessage(e)),
  })

  const nothingToSave = status === s.status && !note.trim() && courier === (s.courier ?? '')
    && awb === (s.trackingNumber ?? '') && trackingUrl === (s.trackingUrl ?? '')
  const trackHref = safeLink(s.trackingUrl)
  const labelHref = safeLink(s.labelUrl)

  return (
    <div style={{ border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)', padding: '1rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'flex-start' }}>
        <div>
          <div style={{ fontWeight: 700 }}>{s.courier || 'Courier not set'}</div>
          <div style={{ fontSize: '0.875rem', marginTop: '0.125rem' }}>
            AWB:{' '}
            {s.trackingNumber
              ? (trackHref ? <a href={trackHref} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--color-primary)' }}>{s.trackingNumber}</a> : s.trackingNumber)
              : <span style={{ color: 'var(--color-text-muted)' }}>not entered</span>}
          </div>
          <div style={{ ...muted, marginTop: '0.125rem' }}>
            Booked {when(s.bookedAt)}{s.dispatchedAt ? ` · dispatched ${when(s.dispatchedAt)}` : ''}{s.deliveredAt ? ` · delivered ${when(s.deliveredAt)}` : ''}
          </div>
        </div>
        <span style={{ fontSize: '0.75rem', fontWeight: 600, padding: '0.125rem 0.5rem', borderRadius: 'var(--radius-round)', background: st.bg, color: st.color }}>{st.label}</span>
      </div>

      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginTop: '0.75rem' }}>
        <DocumentActions label="Label" url={`/shipments/admin/${s.id}/label`} filename={`label-${orderNumber}`} paper="label" compact />
        {labelHref && <a href={labelHref} target="_blank" rel="noopener noreferrer" style={{ ...btnSmall, display: 'inline-flex', alignItems: 'center', textDecoration: 'none' }}>Courier label</a>}
        {!disabled && !editing && <button style={btnSmall} onClick={open}>Update</button>}
      </div>

      {editing && (
        <div style={{ marginTop: '1rem', paddingTop: '1rem', borderTop: '1px solid var(--color-border)' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.75rem' }}>
            <div>
              <label style={labelStyle}>Status</label>
              <select style={inputStyle} value={status} onChange={e => setStatus(e.target.value as ShipmentStatus)}>
                {(Object.keys(STATUS) as ShipmentStatus[]).map(k => <option key={k} value={k}>{STATUS[k].label}</option>)}
              </select>
            </div>
            <div>
              <label style={labelStyle}>Courier</label>
              <input style={inputStyle} value={courier} onChange={e => setCourier(capInput(e, 'words'))} />
            </div>
            <div>
              <label style={labelStyle}>AWB</label>
              <input style={inputStyle} value={awb} onChange={e => setAwb(e.target.value)} />
            </div>
            <div>
              <label style={labelStyle}>Tracking link</label>
              <input style={inputStyle} value={trackingUrl} placeholder="https://" onChange={e => setTrackingUrl(e.target.value)} />
            </div>
            <div style={{ gridColumn: '1 / -1' }}>
              <label style={labelStyle}>Update for the customer (optional)</label>
              <input style={inputStyle} value={note} maxLength={300} placeholder="e.g. Reached Jodhpur hub" onChange={e => setNote(capInput(e, 'first'))} />
            </div>
            <div>
              <label style={labelStyle}>Location (optional)</label>
              <input style={inputStyle} value={location} maxLength={120} onChange={e => setLocation(capInput(e, 'words'))} />
            </div>
          </div>
          <p style={{ ...muted, margin: '0.75rem 0 0' }}>
            "In transit" marks the order dispatched and "Delivered" marks it delivered; the customer is told once.
          </p>
          {error && <div style={errorBox}>{error}</div>}
          <div style={{ display: 'flex', gap: '0.5rem', marginTop: '1rem', justifyContent: 'flex-end' }}>
            <button style={btnSmall} onClick={() => setEditing(false)}>Cancel</button>
            <button
              style={{ ...btnPrimary, opacity: mut.isPending || nothingToSave ? 0.6 : 1, cursor: nothingToSave ? 'not-allowed' : 'pointer' }}
              disabled={mut.isPending || nothingToSave}
              onClick={() => { setError(''); mut.mutate() }}
            >
              {mut.isPending ? 'Saving...' : 'Save'}
            </button>
          </div>
        </div>
      )}

      {s.checkpoints.length > 0 && (
        <ol style={{ listStyle: 'none', margin: '1rem 0 0', padding: 0, borderLeft: '2px solid var(--color-border)' }}>
          {s.checkpoints.map((c, i) => (
            <li key={i} style={{ padding: '0 0 0.75rem 0.875rem', position: 'relative' }}>
              <span aria-hidden style={{ position: 'absolute', left: -5, top: 6, width: 8, height: 8, borderRadius: 'var(--radius-round)', background: i === 0 ? 'var(--color-primary)' : 'var(--color-border-strong)' }} />
              <div style={{ fontSize: '0.875rem', fontWeight: i === 0 ? 600 : 400 }}>{c.description || statusLabel(c.status)}</div>
              <div style={muted}>{[when(c.occurredAt), c.location].filter(Boolean).join(' · ')}</div>
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}
