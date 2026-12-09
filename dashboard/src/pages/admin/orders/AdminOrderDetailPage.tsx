import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { adminService } from '@/services/admin.service'
import type { OrderStatus } from '@/types/api.types'
import { getErrorMessage } from '@/lib/error'
import { DocumentActions } from '@/components/admin/DocumentActions'
import { paymentMethodLabel, statusLabel } from '@/lib/orderStatus'
import { btnType, labelType } from '@/lib/ui'
import OrderShipments from './OrderShipments'
import ConfirmModal from '@/components/admin/ConfirmModal'
import ListError from '@/components/admin/ListError'
import { capInput } from '@/lib/capitalize'

const statusColors: Record<string, { bg: string; color: string }> = {
  placed:            { bg: 'var(--color-info-bg)', color: 'var(--color-info)' },
  confirmed:         { bg: 'var(--color-accent-light)', color: 'var(--color-accent)' },
  in_production:     { bg: 'var(--color-warning-bg)', color: 'var(--color-warning)' },
  ready_to_dispatch: { bg: 'var(--color-marigold-bg)', color: 'var(--color-marigold-text)' },
  dispatched:        { bg: 'var(--color-teal-bg)', color: 'var(--color-teal)' },
  delivered:         { bg: 'var(--color-success-bg)', color: 'var(--color-success)' },
  exchange:          { bg: 'var(--color-plum-bg)', color: 'var(--color-plum)' },
  cancelled:         { bg: 'var(--color-error-bg)', color: 'var(--color-error)' },
  hold:              { bg: 'var(--color-surface-raised)', color: 'var(--color-text-secondary)' },
}

const paymentStatusColors: Record<string, { bg: string; color: string }> = {
  pending:  { bg: 'var(--color-warning-bg)', color: 'var(--color-warning)' },
  success:  { bg: 'var(--color-success-bg)', color: 'var(--color-success)' },
  failed:   { bg: 'var(--color-error-bg)', color: 'var(--color-error)' },
  refunded: { bg: 'var(--color-info-bg)', color: 'var(--color-info)' },
}

function StatusBadge({ status, colors }: { status: string | null | undefined; colors: Record<string, { bg: string; color: string }> }) {
  if (!status) return null
  const c = colors[status] ?? { bg: 'var(--color-surface-raised)', color: 'var(--color-text-secondary)' }
  return (
    <span style={{ display: 'inline-block', padding: '0.2rem 0.625rem', borderRadius: 'var(--radius-full)', fontSize: '0.6875rem', fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase', background: c.bg, color: c.color }}>
      {statusLabel(status)}
    </span>
  )
}

const cardStyle: React.CSSProperties = { background: 'white', padding: '1.5rem', borderRadius: 'var(--radius-lg)', boxShadow: 'var(--shadow-sm)', marginBottom: '1.5rem' }

const btnPrimary: React.CSSProperties = { background: 'var(--color-primary)', color: 'white', padding: '0.625rem 1.25rem', borderRadius: 'var(--radius-md)', fontWeight: 600, border: 'none', cursor: 'pointer', fontSize: '0.9375rem', fontFamily: 'var(--font-body)', ...btnType }

const btnSecondary: React.CSSProperties = { background: 'transparent', color: 'var(--color-text)', padding: '0.625rem 1.25rem', borderRadius: 'var(--radius-md)', fontWeight: 600, border: '1px solid var(--color-border)', cursor: 'pointer', fontSize: '0.9375rem', fontFamily: 'var(--font-body)', ...btnType }

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '0.625rem 0.75rem',
  border: '1px solid var(--color-border)',
  borderRadius: 'var(--radius-md)',
  fontSize: '0.9375rem',
  outline: 'none',
  fontFamily: 'var(--font-body)',
  boxSizing: 'border-box',
  background: 'white',
}

const labelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: '0.8125rem',
  fontWeight: 600,
  color: 'var(--color-text-secondary)',
  marginBottom: '0.375rem',
  textTransform: 'uppercase',
  letterSpacing: '0.04em',
  ...labelType,
}

const ALL_ORDER_STATUSES: OrderStatus[] = [
  'placed', 'confirmed', 'in_production', 'ready_to_dispatch',
  'dispatched', 'delivered', 'exchange', 'cancelled', 'hold',
]

const thStyle: React.CSSProperties = {
  padding: '0.625rem 0.75rem',
  background: 'var(--color-surface-raised)',
  textAlign: 'left',
  fontSize: '0.75rem',
  fontWeight: 600,
  textTransform: 'uppercase',
  letterSpacing: '0.05em',
  color: 'var(--color-text-secondary)',
}

const tdStyle: React.CSSProperties = {
  padding: '0.75rem',
  borderBottom: '1px solid var(--color-border)',
  verticalAlign: 'middle',
  fontSize: '0.9375rem',
}

export default function AdminOrderDetailPage() {
  const { id } = useParams<{ id: string }>()
  const queryClient = useQueryClient()

  const { data: order, isLoading, isError, error: loadError, refetch } = useQuery({
    queryKey: ['admin', 'order', id],
    queryFn: () => adminService.orders.getOne(id!),
    enabled: !!id,
  })

  // The status form is read-only until "Change status" is pressed, so a stray
  // click on the View page cannot start moving an order.
  const [editingStatus, setEditingStatus] = useState(false)
  const [newStatus, setNewStatus] = useState<OrderStatus | ''>('')
  const [statusReason, setStatusReason] = useState('')
  const [statusError, setStatusError] = useState('')

  const closeStatusForm = () => {
    setEditingStatus(false)
    setNewStatus('')
    setStatusReason('')
    setStatusError('')
  }
  const [codError, setCodError] = useState('')
  const [refundError, setRefundError] = useState('')
  const [confirmRefund, setConfirmRefund] = useState(false)

  const statusMutation = useMutation({
    mutationFn: () => adminService.orders.updateStatus(id!, newStatus as OrderStatus, statusReason || undefined),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'order', id] })
      queryClient.invalidateQueries({ queryKey: ['admin', 'orders'] })
      closeStatusForm()
    },
    onError: (err) => setStatusError(getErrorMessage(err)),
  })

  const codMutation = useMutation({
    mutationFn: () => adminService.orders.confirmCOD(id!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'order', id] })
      // The list shows the payment badge too.
      queryClient.invalidateQueries({ queryKey: ['admin', 'orders'] })
      setCodError('')
    },
    onError: (err) => setCodError(getErrorMessage(err)),
  })

  const refundMutation = useMutation({
    mutationFn: () => adminService.orders.refund(id!),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['admin', 'order', id] }); setRefundError(''); setConfirmRefund(false) },
    onError: (err) => setRefundError(getErrorMessage(err)),
  })

  if (isLoading) {
    return (
      <div style={{ padding: '2rem', fontFamily: 'var(--font-body)' }}>
        <style>{`@keyframes shimmer{0%{background-position:200% 0}100%{background-position:-200% 0}}`}</style>
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} style={{ ...cardStyle, height: 120 }}>
            <div style={{ height: 16, width: '40%', borderRadius: 4, background: 'linear-gradient(90deg,var(--color-border) 25%,var(--color-surface-raised) 50%,var(--color-border) 75%)', backgroundSize: '200% 100%', animation: 'shimmer 1.4s infinite', marginBottom: '0.75rem' }} />
            <div style={{ height: 12, width: '60%', borderRadius: 4, background: 'linear-gradient(90deg,var(--color-border) 25%,var(--color-surface-raised) 50%,var(--color-border) 75%)', backgroundSize: '200% 100%', animation: 'shimmer 1.4s infinite' }} />
          </div>
        ))}
      </div>
    )
  }

  // A failed request (timeout, missing permission) is not "not found".
  if (isError && !order) {
    return <ListError error={loadError} onRetry={() => void refetch()} />
  }

  if (!order) {
    return (
      <div style={{ padding: '2rem', fontFamily: 'var(--font-body)', color: 'var(--color-text-secondary)' }}>
        Order not found.
      </div>
    )
  }

  const subtotal = parseFloat(order.subtotal)
  const shipping = parseFloat(order.shippingAmount)
  const discount = parseFloat(order.discountAmount)
  // Itemised only when the named lines add up to what was charged — combined
  // discounts are capped at the subtotal, and a list that does not sum to the
  // discount row would read as an arithmetic error.
  const discountLines = order.discountLines && Math.abs(order.discountLines.reduce((n, d) => n + d.amount, 0) - discount) < 0.01
    ? order.discountLines : []
  const tax = parseFloat(order.taxAmount ?? '0')
  const final = parseFloat(order.totalAmount)
  // The server lists the moves it will accept (M2 lifecycle). An older API sends
  // none, and then every status is offered as before.
  const statusOptions = order.nextStatuses ?? ALL_ORDER_STATUSES.filter(s => s !== order.status)
  // COD cash can be confirmed once the parcel has gone out (the API also
  // accepts a held order that has a shipment, and says so if it has none).
  const codCollectable = ['dispatched', 'delivered', 'exchange', 'hold'].includes(order.status)

  return (
    <div className="admin-page">
      <style>{`.order-detail-grid{display:grid;grid-template-columns:2fr 1fr;gap:1.5rem;align-items:start}@media(max-width:767px){.order-detail-grid{grid-template-columns:1fr}}`}</style>
      <div className="order-detail-grid">
        <div>
          <div style={cardStyle}>
            <Link
              to="/admin/orders"
              style={{ color: 'var(--color-text-secondary)', fontSize: '0.875rem', textDecoration: 'none', display: 'inline-block', marginBottom: '1rem' }}
            >
              ← Back to Orders
            </Link>
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
              <div>
                <h1 style={{ fontFamily: 'var(--font-heading)', fontSize: '1.5rem', fontWeight: 400, color: 'var(--color-text)', margin: '0 0 0.25rem' }}>
                  Order #{order.orderNumber}
                </h1>
                <div style={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)' }}>
                  {new Date(order.createdAt).toLocaleDateString('en-IN', { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                </div>
              </div>
              <StatusBadge status={order.status} colors={statusColors} />
            </div>

            {/* FR-8.4. View opens the HTML in a tab, Print goes straight to the
                print dialog, PDF downloads a file. The packing slip deliberately
                carries no prices; it travels in the box. */}
            <div style={{ marginTop: '1.25rem', paddingTop: '1rem', borderTop: '1px solid var(--color-border)' }}>
              <div style={{ ...labelStyle, marginBottom: '0.75rem' }}>Documents</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                <DocumentActions label="Invoice" url={`/orders/admin/${order.id}/invoice`} filename={`invoice-${order.orderNumber}`} />
                <DocumentActions label="Packing slip" url={`/orders/admin/${order.id}/packing-slip`} filename={`packing-slip-${order.orderNumber}`} />
              </div>
            </div>
            {order.statusReason && (
              <div style={{ marginTop: '0.75rem', padding: '0.75rem', background: 'var(--color-surface-raised)', borderRadius: 'var(--radius-md)', fontSize: '0.875rem', color: 'var(--color-text-secondary)', borderLeft: '3px solid var(--color-accent)' }}>
                {order.statusReason}
              </div>
            )}
          </div>

          <div style={cardStyle}>
            <h2 style={{ fontFamily: 'var(--font-heading)', fontSize: '1.125rem', fontWeight: 400, color: 'var(--color-text)', margin: '0 0 1rem' }}>
              Order Status
            </h2>
            {!editingStatus ? (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                  <span style={{ ...labelStyle, marginBottom: 0 }}>Current</span>
                  <StatusBadge status={order.status} colors={statusColors} />
                </div>
                {statusOptions.length > 0 ? (
                  <button style={btnSecondary} onClick={() => setEditingStatus(true)}>
                    Change status
                  </button>
                ) : (
                  <span style={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)' }}>No further changes possible</span>
                )}
              </div>
            ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <div>
                <label style={labelStyle}>New Status</label>
                <select
                  style={inputStyle}
                  value={newStatus}
                  disabled={statusOptions.length === 0}
                  onChange={e => setNewStatus(e.target.value as OrderStatus | '')}
                >
                  <option value="">{statusOptions.length ? 'Select status...' : 'No further changes possible'}</option>
                  {statusOptions.map(s => (
                    <option key={s} value={s}>{statusLabel(s)}</option>
                  ))}
                </select>
                {newStatus === 'cancelled' && (
                  <p style={{ margin: '0.375rem 0 0', fontSize: '0.8125rem', color: 'var(--color-text-secondary)' }}>
                    Cancelling returns the stock to the shelf and cannot be undone.
                  </p>
                )}
              </div>
              <div>
                {/* A cancellation must say why: the reason goes to the customer
                    (order page + cancellation email). The API refuses one without. */}
                <label style={labelStyle}>{newStatus === 'cancelled' ? 'Reason (required — the customer sees it)' : 'Reason (optional)'}</label>
                <textarea
                  style={{ ...inputStyle, resize: 'vertical' }}
                  rows={2}
                  placeholder={newStatus === 'cancelled' ? 'Why is this order being cancelled?' : 'Reason (optional)'}
                  value={statusReason}
                  onChange={e => { setStatusReason(capInput(e, 'first')); setStatusError('') }}
                />
              </div>
              <div>
                <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
                  <button
                    style={{ ...btnPrimary, opacity: !newStatus || statusMutation.isPending ? 0.6 : 1, cursor: !newStatus || statusMutation.isPending ? 'not-allowed' : 'pointer' }}
                    disabled={!newStatus || statusMutation.isPending}
                    onClick={() => {
                      if (newStatus === 'cancelled' && !statusReason.trim()) {
                        setStatusError('Enter a reason for cancelling. The customer sees it on their order and in the cancellation email.')
                        return
                      }
                      statusMutation.mutate()
                    }}
                  >
                    {statusMutation.isPending ? 'Updating...' : 'Update Status'}
                  </button>
                  <button style={btnSecondary} disabled={statusMutation.isPending} onClick={closeStatusForm}>
                    Cancel
                  </button>
                </div>
                {statusError && <p style={{ marginTop: '0.5rem', fontSize: '0.875rem', color: 'var(--color-error)' }}>{statusError}</p>}
              </div>
            </div>
            )}

            {/* Every move with its reason: the order keeps only the latest
                reason, so a Hold or Confirm note was lost once it moved on. */}
            {order.statusHistory && order.statusHistory.length > 0 && (
              <div style={{ marginTop: '1.25rem', paddingTop: '1rem', borderTop: '1px solid var(--color-border)' }}>
                <div style={{ ...labelStyle, marginBottom: '0.75rem' }}>Status history</div>
                <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: '0.625rem' }}>
                  {[...order.statusHistory].reverse().map((h, i) => (
                    <li key={i} style={{ fontSize: '0.875rem', color: 'var(--color-text)' }}>
                      <div>
                        <strong style={{ fontWeight: 600 }}>{h.to ? statusLabel(h.to) : 'Status changed'}</strong>
                        {h.from && <span style={{ color: 'var(--color-text-secondary)' }}> (from {statusLabel(h.from)})</span>}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
                        {new Date(h.at).toLocaleString('en-IN', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                        {h.by && ` · ${h.by}`}
                      </div>
                      {h.reason && (
                        <div style={{ marginTop: '0.25rem', color: 'var(--color-text-secondary)', overflowWrap: 'anywhere' }}>
                          Reason: {h.reason}
                        </div>
                      )}
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </div>

          <div style={cardStyle}>
            <h2 style={{ fontFamily: 'var(--font-heading)', fontSize: '1.125rem', fontWeight: 400, color: 'var(--color-text)', margin: '0 0 1rem' }}>
              Order Items
            </h2>
            <div className="admin-table-wrap">
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  {['', 'Product', 'Variant', 'Qty', 'Unit Price', 'Total'].map(h => (
                    <th key={h} style={thStyle}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {order.items.map(item => {
                  const primaryImg = item.product.images.find(i => i.sortOrder === 0) ?? item.product.images[0]
                  const unitPrice = parseFloat(item.unitPrice)
                  const lineTotal = unitPrice * item.quantity
                  return (
                    <tr key={item.id}>
                      <td style={tdStyle}>
                        {primaryImg
                          ? <img src={primaryImg.url} alt={item.product.name} style={{ width: 40, height: 40, objectFit: 'cover', borderRadius: 'var(--radius-md)', display: 'block' }} />
                          : <div style={{ width: 40, height: 40, borderRadius: 'var(--radius-md)', background: 'var(--color-border)' }} />
                        }
                      </td>
                      <td style={tdStyle}>
                        <div style={{ fontWeight: 600, color: 'var(--color-text)' }}>{item.product.name}</div>
                        {item.isCustom && (
                          <span style={{ display: 'inline-block', marginTop: '0.2rem', padding: '0.1rem 0.4rem', background: 'var(--color-warning-bg)', color: 'var(--color-warning)', borderRadius: 4, fontSize: '0.6875rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                            Custom
                          </span>
                        )}
                        {item.isCustom && (
                          item.measurements && item.measurements.length > 0 ? (
                            <div style={{ marginTop: '0.375rem', fontSize: '0.8125rem', color: 'var(--color-text-secondary)', lineHeight: 1.5 }}>
                              {item.measurements.map(m => `${m.parameterName} ${parseFloat(m.value)} ${m.unit}`).join(' · ')}
                            </div>
                          ) : (
                            <div style={{ marginTop: '0.375rem', fontSize: '0.8125rem', color: 'var(--color-error)' }}>
                              No measurements on this line — contact the customer before cutting.
                            </div>
                          )
                        )}
                      </td>
                      <td style={{ ...tdStyle, color: 'var(--color-text-secondary)', fontSize: '0.875rem' }}>
                        {item.variant
                          ? [item.variant.size && `Size: ${item.variant.size}`, item.variant.colour && `Colour: ${item.variant.colour}`].filter(Boolean).join(' / ')
                          : '—'
                        }
                      </td>
                      <td style={{ ...tdStyle, textAlign: 'center' }}>{item.quantity}</td>
                      <td style={{ ...tdStyle, whiteSpace: 'nowrap' }}>₹ {unitPrice.toLocaleString('en-IN')}</td>
                      <td style={{ ...tdStyle, whiteSpace: 'nowrap', fontWeight: 600 }}>₹ {lineTotal.toLocaleString('en-IN')}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            </div>
          </div>

          <div style={cardStyle}>
            <h2 style={{ fontFamily: 'var(--font-heading)', fontSize: '1.125rem', fontWeight: 400, color: 'var(--color-text)', margin: '0 0 1rem' }}>
              Payment
            </h2>
            <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap', marginBottom: '1rem' }}>
              <span style={{ padding: '0.3rem 0.875rem', borderRadius: 'var(--radius-md)', background: 'var(--color-surface-raised)', fontWeight: 700, fontSize: '0.875rem', textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--color-text)' }}>
                {paymentMethodLabel(order.paymentMethod)}
              </span>
              <StatusBadge status={order.paymentStatus} colors={paymentStatusColors} />
            </div>
            {order.payment && order.paymentMethod !== 'cod' && (order.payment.transactionId || order.payment.providerOrderId || order.payment.failureReason) && (
              <dl style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '0.375rem 1rem', margin: '0 0 1rem', fontSize: '0.875rem' }}>
                {order.payment.transactionId && (<><dt style={{ color: 'var(--color-text-muted)' }}>Payment ID</dt><dd style={{ margin: 0, fontFamily: 'monospace', wordBreak: 'break-all' }}>{order.payment.transactionId}</dd></>)}
                {order.payment.providerOrderId && (<><dt style={{ color: 'var(--color-text-muted)' }}>Gateway order</dt><dd style={{ margin: 0, fontFamily: 'monospace', wordBreak: 'break-all' }}>{order.payment.providerOrderId}</dd></>)}
                {order.payment.paidAt && (<><dt style={{ color: 'var(--color-text-muted)' }}>Paid at</dt><dd style={{ margin: 0 }}>{new Date(order.payment.paidAt).toLocaleString('en-IN')}</dd></>)}
                {Number(order.payment.refundedAmount ?? 0) > 0 && (<><dt style={{ color: 'var(--color-text-muted)' }}>Refunded</dt><dd style={{ margin: 0 }}>₹ {Number(order.payment.refundedAmount).toLocaleString('en-IN')}</dd></>)}
                {order.paymentStatus === 'failed' && order.payment.failureReason && (<><dt style={{ color: 'var(--color-text-muted)' }}>Last failure</dt><dd style={{ margin: 0 }}>{order.payment.failureReason}</dd></>)}
              </dl>
            )}
            {order.paymentMethod === 'online' && order.status === 'placed' && order.paymentStatus !== 'success' && (
              <p style={{ margin: '0 0 1rem', fontSize: '0.875rem', color: 'var(--color-warning)' }}>
                Awaiting online payment. The order confirms itself when the payment lands; the customer can pay from their order page.
              </p>
            )}
            {order.paymentStatus === 'success' && order.status === 'cancelled' && (
              <p style={{ margin: '0 0 1rem', fontSize: '0.875rem', color: 'var(--color-error)' }}>
                {order.paymentMethod === 'cod'
                  ? 'This order is cancelled but its cash was marked as collected. If the customer paid, hand it back; either way, Issue Refund clears the mark.'
                  : 'This order is cancelled but its payment was taken. Refund it.'}
              </p>
            )}
            {/* Cash is collected at the door; the API refuses to mark it earlier. */}
            {order.paymentMethod === 'cod' && order.paymentStatus === 'pending' && !codCollectable && order.status !== 'cancelled' && (
              <p style={{ margin: '0 0 1rem', fontSize: '0.875rem', color: 'var(--color-text-secondary)' }}>
                Cash on delivery — collected at the door. Confirm it here once the order has been dispatched.
              </p>
            )}
            <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
              {order.paymentMethod === 'cod' && order.paymentStatus === 'pending' && codCollectable && (
                <button
                  style={{ ...btnPrimary, background: 'var(--color-success)', opacity: codMutation.isPending ? 0.6 : 1, cursor: codMutation.isPending ? 'not-allowed' : 'pointer' }}
                  disabled={codMutation.isPending}
                  onClick={() => codMutation.mutate()}
                >
                  {codMutation.isPending ? 'Confirming...' : 'Confirm COD Payment'}
                </button>
              )}
              {order.paymentStatus === 'success' && (order.status === 'delivered' || order.status === 'cancelled') && (
                <button
                  style={{ background: 'transparent', color: 'var(--color-error)', padding: '0.625rem 1.25rem', borderRadius: 'var(--radius-md)', fontWeight: 600, border: '2px solid var(--color-error)', cursor: refundMutation.isPending ? 'not-allowed' : 'pointer', fontSize: '0.9375rem', fontFamily: 'var(--font-body)', opacity: refundMutation.isPending ? 0.6 : 1 }}
                  disabled={refundMutation.isPending}
                  onClick={() => { setRefundError(''); setConfirmRefund(true) }}
                >
                  {refundMutation.isPending ? 'Processing...' : 'Issue Refund'}
                </button>
              )}
            </div>
            {codError && <p style={{ marginTop: '0.5rem', fontSize: '0.875rem', color: 'var(--color-error)' }}>{codError}</p>}
            {refundError && !confirmRefund && <p style={{ marginTop: '0.5rem', fontSize: '0.875rem', color: 'var(--color-error)' }}>{refundError}</p>}
            <ConfirmModal
              isOpen={confirmRefund}
              title="Issue refund"
              message={order.paymentMethod === 'cod'
                ? 'Mark this cash-on-delivery payment as refunded? Hand the cash back separately.'
                : `Send ₹ ${(Number(order.totalAmount) - Number(order.payment?.refundedAmount ?? 0)).toLocaleString('en-IN')} back to the customer through ${order.payment?.gateway ?? 'the gateway'}? This moves real money and cannot be undone.`}
              confirmLabel="Refund"
              isPending={refundMutation.isPending}
              error={refundError}
              onConfirm={() => refundMutation.mutate()}
              onCancel={() => setConfirmRefund(false)}
            />
          </div>

          <OrderShipments order={order} />
        </div>

        <div>
          <div style={cardStyle}>
            <h2 style={{ fontFamily: 'var(--font-heading)', fontSize: '1.125rem', fontWeight: 400, color: 'var(--color-text)', margin: '0 0 1rem' }}>
              Order Summary
            </h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.625rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9375rem' }}>
                <span style={{ color: 'var(--color-text-secondary)' }}>Subtotal</span>
                <span>₹ {subtotal.toLocaleString('en-IN')}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9375rem' }}>
                <span style={{ color: 'var(--color-text-secondary)' }}>Shipping</span>
                <span>₹ {shipping.toLocaleString('en-IN')}</span>
              </div>
              {discount > 0 && (discountLines.length
                ? discountLines.map((d) => (
                    <div key={`${d.kind}-${d.label}`} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9375rem' }}>
                      <span style={{ color: 'var(--color-text-secondary)' }}>{d.label}</span>
                      <span style={{ color: 'var(--color-error)' }}>-₹ {d.amount.toLocaleString('en-IN')}</span>
                    </div>
                  ))
                : (
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9375rem' }}>
                    <span style={{ color: 'var(--color-text-secondary)' }}>Discount</span>
                    <span style={{ color: 'var(--color-error)' }}>-₹ {discount.toLocaleString('en-IN')}</span>
                  </div>
                ))}
              {tax > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9375rem' }}>
                  <span style={{ color: 'var(--color-text-secondary)' }}>GST</span>
                  <span>₹ {tax.toLocaleString('en-IN')}</span>
                </div>
              )}
              <hr style={{ border: 'none', borderTop: '1px solid var(--color-border)', margin: '0.25rem 0' }} />
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '1.125rem', fontWeight: 700, color: 'var(--color-text)' }}>
                <span>Total</span>
                <span>₹ {final.toLocaleString('en-IN')}</span>
              </div>
            </div>
          </div>

          {order.customer && (
            <div style={cardStyle}>
              <h2 style={{ fontFamily: 'var(--font-heading)', fontSize: '1.125rem', fontWeight: 400, color: 'var(--color-text)', margin: '0 0 1rem' }}>
                Customer
              </h2>
              <div style={{ fontSize: '0.9375rem', color: 'var(--color-text)', lineHeight: 1.7, overflowWrap: 'anywhere' }}>
                <div style={{ fontWeight: 700 }}>
                  {order.customer.name || (order.customer.isGuest ? 'Guest checkout' : '—')}
                </div>
                {order.customer.email && <div><a href={`mailto:${order.customer.email}`} style={{ color: 'var(--color-primary)' }}>{order.customer.email}</a></div>}
                {order.customer.phone && <div><a href={`tel:${order.customer.phone}`} style={{ color: 'var(--color-primary)' }}>{order.customer.phone}</a></div>}
              </div>
            </div>
          )}

          <div style={cardStyle}>
            <h2 style={{ fontFamily: 'var(--font-heading)', fontSize: '1.125rem', fontWeight: 400, color: 'var(--color-text)', margin: '0 0 1rem' }}>
              Shipping Address
            </h2>
            {(() => {
              const addr = order.address ?? (order.addressSnapshot as typeof order.address | undefined)
              return addr ? (
                <div style={{ fontSize: '0.9375rem', color: 'var(--color-text)', lineHeight: 1.7 }}>
                  {order.addressSnapshot?.recipientName && <div style={{ fontWeight: 700 }}>{order.addressSnapshot.recipientName}</div>}
                  {addr.label && <div style={{ fontWeight: order.addressSnapshot?.recipientName ? 400 : 700, marginBottom: '0.25rem', color: order.addressSnapshot?.recipientName ? 'var(--color-text-secondary)' : undefined }}>{addr.label}</div>}
                  <div>{addr.line1}</div>
                  {addr.line2 && <div>{addr.line2}</div>}
                  <div>{addr.city}, {addr.state} {addr.postalCode}</div>
                  <div style={{ color: 'var(--color-text-secondary)' }}>{addr.country}</div>
                  {order.addressSnapshot?.phone && <div>Delivery phone: {order.addressSnapshot.phone}</div>}
                </div>
              ) : (
                <p style={{ fontSize: '0.9375rem', color: 'var(--color-text-muted)' }}>Address not available</p>
              )
            })()}
          </div>
        </div>
      </div>
    </div>
  )
}
