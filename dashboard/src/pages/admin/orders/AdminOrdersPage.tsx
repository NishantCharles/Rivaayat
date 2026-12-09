import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { adminService } from '@/services/admin.service'
import type { BulkStatusResult } from '@/services/admin.service'
import { downloadCsv } from '@/lib/download'
import { DocumentActions } from '@/components/admin/DocumentActions'
import { ORDER_STATUS_LABEL, paymentMethodLabel, statusLabel } from '@/lib/orderStatus'
import { getErrorMessage } from '@/lib/error'
import type { Order, OrderStatus } from '@/types/api.types'
import { btnType } from '@/lib/ui'
import ListError from '@/components/admin/ListError'
import { capInput } from '@/lib/capitalize'

const btnExport: React.CSSProperties = { background: 'transparent', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)', padding: '0.625rem 1rem', fontSize: '0.875rem', fontWeight: 600, cursor: 'pointer', fontFamily: 'var(--font-body)', color: 'var(--color-text)', minHeight: '2.75rem', whiteSpace: 'nowrap', ...btnType }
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

const ALL_STATUSES: Array<{ label: string; value: OrderStatus | '' }> = [
  { label: 'All', value: '' },
  ...(Object.keys(ORDER_STATUS_LABEL) as OrderStatus[]).map(value => ({ label: ORDER_STATUS_LABEL[value], value })),
]

const cardStyle: React.CSSProperties = { background: 'white', borderRadius: 'var(--radius-lg)', boxShadow: 'var(--shadow-sm)', overflow: 'hidden' }

const inputStyle: React.CSSProperties = {
  padding: '0.625rem 0.75rem',
  border: '1px solid var(--color-border)',
  borderRadius: 'var(--radius-md)',
  fontSize: '0.9375rem',
  outline: 'none',
  fontFamily: 'var(--font-body)',
  background: 'white',
  flex: 1,
}

const btnSecondary: React.CSSProperties = {
  background: 'transparent',
  color: 'var(--color-text)',
  padding: '0.625rem 1.25rem',
  borderRadius: 'var(--radius-md)',
  fontWeight: 600,
  border: '1px solid var(--color-border)',
  cursor: 'pointer',
  fontSize: '0.9375rem',
  fontFamily: 'var(--font-body)',
  ...btnType,
}

const thStyle: React.CSSProperties = {
  padding: '0.75rem 1rem',
  background: 'var(--color-surface-raised)',
  textAlign: 'left',
  fontSize: '0.8125rem',
  fontWeight: 600,
  textTransform: 'uppercase',
  letterSpacing: '0.05em',
  color: 'var(--color-text-secondary)',
  whiteSpace: 'nowrap',
}

const tdStyle: React.CSSProperties = {
  padding: '0.75rem 1rem',
  borderBottom: '1px solid var(--color-border)',
  verticalAlign: 'middle',
}

function SkeletonRow() {
  return (
    <tr>
      {Array.from({ length: 7 }).map((_, i) => (
        <td key={i} style={tdStyle}>
          <div style={{ height: 16, borderRadius: 4, background: 'linear-gradient(90deg,var(--color-border) 25%,var(--color-surface-raised) 50%,var(--color-border) 75%)', backgroundSize: '200% 100%', animation: 'shimmer 1.4s infinite' }} />
        </td>
      ))}
    </tr>
  )
}

export default function AdminOrdersPage() {
  const queryClient = useQueryClient()
  // `?status=` seeds the filter, so the dashboard's queue tiles open the list
  // already narrowed. Anything that is not a known status is ignored.
  const [searchParams] = useSearchParams()
  const [status, setStatus] = useState<OrderStatus | ''>(() => {
    const fromUrl = searchParams.get('status')
    return fromUrl && fromUrl in ORDER_STATUS_LABEL ? (fromUrl as OrderStatus) : ''
  })

  // FR-8.5 — bulk selection. Held as a Set of ids rather than a flag on each
  // row so that changing page or filter simply drops the rows from view without
  // the selection silently applying to orders the admin can no longer see.
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [bulkStatus, setBulkStatus] = useState<OrderStatus | ''>('')
  const [bulkReason, setBulkReason] = useState('')
  const [bulkResult, setBulkResult] = useState<BulkStatusResult | null>(null)
  const [bulkError, setBulkError] = useState('')
  const [search, setSearch] = useState('')
  const [searchInput, setSearchInput] = useState('')
  const [page, setPage] = useState(1)

  const PAGE_SIZE = 20

  // Page, status and search all go to the server. Pulling every order down and
  // slicing it here worked at seven orders and would not at seven thousand.
  const { data, isLoading, isError, error: loadError, refetch } = useQuery({
    queryKey: ['admin', 'orders', page, status, search],
    queryFn: () => adminService.orders.getAll({
      page,
      limit: PAGE_SIZE,
      ...(status ? { status } : {}),
      ...(search ? { search } : {}),
    }),
    placeholderData: (prev) => prev,
  })

  const orders: Order[] = data?.items ?? []

  // Only ids still visible can be acted on. A selection left over from another
  // page would otherwise move orders the admin is no longer looking at.
  const visibleSelected = orders.filter(o => selected.has(o.id))

  const bulkMut = useMutation({
    mutationFn: () =>
      adminService.orders.bulkStatus(
        visibleSelected.map(o => o.id),
        bulkStatus as OrderStatus,
        bulkReason.trim() || undefined,
      ),
    onSuccess: (result: BulkStatusResult) => {
      setBulkError('')
      setBulkResult(result)
      setSelected(new Set())
      setBulkReason('')
      queryClient.invalidateQueries({ queryKey: ['admin', 'orders'] })
    },
    onError: (e: unknown) => { setBulkError(getErrorMessage(e)); setBulkResult(null) },
  })

  function toggleOne(id: string) {
    setSelected(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id); else next.add(id)
      return next
    })
    setBulkResult(null)
  }

  function toggleAllOnPage() {
    const allSelected = orders.length > 0 && orders.every(o => selected.has(o.id))
    setSelected(prev => {
      const next = new Set(prev)
      for (const o of orders) { if (allSelected) next.delete(o.id); else next.add(o.id) }
      return next
    })
    setBulkResult(null)
  }
  const total = data?.total ?? 0
  const totalPages = data?.totalPages ?? 1

  // A bulk outcome describes the rows it was applied to. Once the admin
  // searches, clears, filters or pages, those rows are gone from view and the
  // message would read as if it were about the new list.
  function clearBulkFeedback() {
    setBulkResult(null)
    setBulkError('')
  }

  function handleSearch(e: React.FormEvent) {
    e.preventDefault()
    setSearch(searchInput)
    setPage(1)
    clearBulkFeedback()
  }

  function handleStatusChange(s: OrderStatus | '') {
    setStatus(s)
    setPage(1)
    clearBulkFeedback()
  }

  function goToPage(p: number) {
    setPage(p)
    clearBulkFeedback()
  }

  return (
    <div className="admin-page">
      <style>{`@keyframes shimmer{0%{background-position:200% 0}100%{background-position:-200% 0}}`}</style>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap', marginBottom: '1.5rem' }}>
        <h1 style={{ fontFamily: 'var(--font-heading)', fontSize: '1.75rem', fontWeight: 400, color: 'var(--color-text)', margin: 0 }}>
          Orders
        </h1>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem', flexWrap: 'wrap' }}>
        {/* Exports the whole filtered set, not just this page */}
        <button
          style={btnExport}
          onClick={() => downloadCsv('/orders/admin/export', {
            ...(status ? { status } : {}),
            ...(search ? { search } : {}),
          }, 'orders')}
        >
          Export CSV
        </button>
        {/* FR-8.5 — the sheet the courier signs. Same filters as the list, so
            an admin filters to "Ready to dispatch" and prints what they are
            handing over. */}
        <DocumentActions
          label="Manifest"
          url={`/orders/admin/manifest${status || search
            ? '?' + new URLSearchParams({ ...(status ? { status } : {}), ...(search ? { search } : {}) }).toString()
            : ''}`}
          filename={`dispatch-manifest${status ? `-${status}` : ''}-${new Date().toISOString().slice(0, 10)}`}
          labelWidth="auto"
        />
        </div>
      </div>

      <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '1rem', flexWrap: 'wrap', alignItems: 'center' }}>
        <form onSubmit={handleSearch} style={{ display: 'flex', gap: '0.75rem', flex: 1, minWidth: 240 }}>
          <input
            style={inputStyle}
            placeholder="Search by order number..."
            value={searchInput}
            onChange={e => setSearchInput(e.target.value)}
          />
          <button type="submit" style={btnSecondary}>Search</button>
          {(search || searchInput) && (
            <button
              type="button"
              style={btnSecondary}
              onClick={() => { setSearch(''); setSearchInput(''); setPage(1); clearBulkFeedback() }}
            >
              Clear
            </button>
          )}
        </form>
      </div>

      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '1.5rem' }}>
        {ALL_STATUSES.map(({ label, value }) => {
          const active = value === status
          return (
            <button
              key={label}
              onClick={() => handleStatusChange(value)}
              style={{
                padding: '0.5rem 1rem',
                borderRadius: 'var(--radius-md)',
                fontWeight: 600,
                fontSize: '0.8125rem',
                cursor: 'pointer',
                whiteSpace: 'nowrap',
                border: active ? 'none' : '1px solid var(--color-border)',
                background: active ? 'var(--color-primary)' : 'white',
                color: active ? 'white' : 'var(--color-text-secondary)',
                fontFamily: 'var(--font-body)',
                transition: 'var(--transition-fast)',
              }}
            >
              {label}
            </button>
          )
        })}
      </div>

      {visibleSelected.length > 0 && (
        <div style={{
          display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap',
          padding: '0.75rem 1rem', marginBottom: '1rem',
          background: 'var(--color-surface-raised)', borderRadius: 'var(--radius-md)',
          border: '1px solid var(--color-border)',
        }}>
          <strong style={{ fontSize: '0.875rem' }}>
            {visibleSelected.length} selected
          </strong>
          <select
            style={{ ...inputStyle, width: 'auto', minWidth: '11rem' }}
            value={bulkStatus}
            onChange={e => setBulkStatus(e.target.value as OrderStatus | '')}
          >
            <option value="">Move to...</option>
            {/* ALL_STATUSES carries a blank "All" entry for the filter chips;
                as a bulk destination that would mean nothing, so it is dropped. */}
            {ALL_STATUSES.filter(o => o.value !== '').map(({ label, value }) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
          <input
            style={{ ...inputStyle, width: 'auto', flex: 1, minWidth: '12rem' }}
            placeholder={bulkStatus === 'cancelled' ? 'Reason (required, the customers see it)' : 'Reason (optional, saved on every order)'}
            aria-label={bulkStatus === 'cancelled' ? 'Reason for cancelling (required)' : 'Reason (optional)'}
            value={bulkReason}
            onChange={e => setBulkReason(capInput(e, 'first'))}
          />
          <button
            style={{ ...btnSecondary, opacity: !bulkStatus || bulkMut.isPending ? 0.5 : 1 }}
            disabled={!bulkStatus || bulkMut.isPending}
            onClick={() => {
              // The API refuses a cancellation without a reason; say so here first.
              if (bulkStatus === 'cancelled' && !bulkReason.trim()) {
                setBulkResult(null)
                setBulkError('Enter a reason for cancelling. Each customer sees it on their order and in the cancellation email.')
                return
              }
              bulkMut.mutate()
            }}
          >
            {bulkMut.isPending ? 'Applying...' : `Apply to ${visibleSelected.length}`}
          </button>
          <button style={btnSecondary} onClick={() => { setSelected(new Set()); clearBulkFeedback() }}>
            Clear
          </button>
        </div>
      )}

      {bulkError && (
        <div style={{ marginBottom: '1rem', padding: '0.75rem 1rem', borderRadius: 'var(--radius-md)', background: 'var(--color-error-bg)', color: 'var(--color-error)', fontSize: '0.875rem' }}>
          {bulkError}
        </div>
      )}

      {/* ⚠️ Every id is accounted for, not just the successes. An admin who
          believes they dispatched forty parcels but dispatched thirty-eight
          finds out from the courier, not from us. */}
      {/* The box's colour follows the outcome: a green "0 orders updated" read
          as success when every order had been refused. */}
      {bulkResult && (
        <div
          role={bulkResult.failed.length > 0 ? 'alert' : 'status'}
          style={{
            marginBottom: '1rem', padding: '0.75rem 1rem', borderRadius: 'var(--radius-md)', fontSize: '0.875rem',
            ...(bulkResult.failed.length === 0
              ? { background: 'var(--color-success-bg)', color: 'var(--color-success)' }
              : bulkResult.updatedCount === 0
                ? { background: 'var(--color-error-bg)', color: 'var(--color-error)' }
                : { background: 'var(--color-warning-bg)', color: 'var(--color-warning)' }),
          }}
        >
          <div><strong>{bulkResult.updatedCount}</strong> order{bulkResult.updatedCount === 1 ? '' : 's'} updated.</div>
          {bulkResult.unchanged.length > 0 && (
            <div style={{ marginTop: '0.25rem', color: 'var(--color-text-secondary)' }}>
              Already in that status, left alone: {bulkResult.unchanged.map(u => u.orderNumber).join(', ')}
            </div>
          )}
          {bulkResult.failed.length > 0 && (
            <div style={{ marginTop: '0.25rem', color: 'var(--color-error)' }}>
              Not updated: {bulkResult.failed.map(f => `${orders.find(o => o.id === f.id)?.orderNumber ?? f.id.slice(0, 8)} (${f.reason})`).join(', ')}
            </div>
          )}
        </div>
      )}

      <div style={cardStyle}>
        <div className="admin-table-wrap">
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr>
              <th style={{ ...thStyle, width: '2.5rem' }}>
                <input
                  type="checkbox"
                  aria-label="Select every order on this page"
                  checked={orders.length > 0 && orders.every(o => selected.has(o.id))}
                  onChange={toggleAllOnPage}
                />
              </th>
              {['Order #', 'Date', 'Items', 'Amount', 'Payment', 'Status', 'Action'].map(h => (
                <th key={h} style={thStyle}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {isError
              ? <tr><td colSpan={8}><ListError error={loadError} onRetry={() => void refetch()} /></td></tr>
              : isLoading
              ? Array.from({ length: 5 }).map((_, i) => <SkeletonRow key={i} />)
              : orders.length === 0
                ? (
                  <tr>
                    <td colSpan={8} style={{ padding: '3rem', textAlign: 'center', color: 'var(--color-text-secondary)' }}>
                      No orders found.
                    </td>
                  </tr>
                )
                : orders.map(order => (
                  <tr key={order.id} style={selected.has(order.id) ? { background: 'var(--color-surface-raised)' } : undefined}>
                    <td style={tdStyle}>
                      <input
                        type="checkbox"
                        aria-label={`Select order ${order.orderNumber}`}
                        checked={selected.has(order.id)}
                        onChange={() => toggleOne(order.id)}
                      />
                    </td>
                    <td style={{ ...tdStyle, fontWeight: 600, fontSize: '0.9375rem', color: 'var(--color-text)' }}>
                      {order.orderNumber}
                    </td>
                    <td style={{ ...tdStyle, fontSize: '0.8125rem', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap' }}>
                      {new Date(order.createdAt).toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' })}
                    </td>
                    <td style={{ ...tdStyle, fontSize: '0.9375rem', textAlign: 'center' }}>
                      {order.items.length}
                    </td>
                    <td style={{ ...tdStyle, fontSize: '0.9375rem', whiteSpace: 'nowrap', fontWeight: 600 }}>
                      ₹ {parseFloat(order.totalAmount).toLocaleString('en-IN')}
                    </td>
                    <td style={tdStyle}>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                        <span style={{ fontSize: '0.8125rem', color: 'var(--color-text)', fontWeight: 600 }}>
                          {paymentMethodLabel(order.paymentMethod)}
                        </span>
                        <StatusBadge status={order.paymentStatus} colors={paymentStatusColors} />
                      </div>
                    </td>
                    <td style={tdStyle}>
                      <StatusBadge status={order.status} colors={statusColors} />
                    </td>
                    <td style={tdStyle}>
                      <Link
                        to={`/admin/orders/${order.id}`}
                        style={{ color: 'var(--color-primary)', fontWeight: 600, fontSize: '0.9375rem', textDecoration: 'none' }}
                      >
                        View
                      </Link>
                    </td>
                  </tr>
                ))
            }
          </tbody>
        </table>
        </div>

        {!isLoading && totalPages > 1 && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', justifyContent: 'center', padding: '1rem' }}>
            <button style={btnSecondary} disabled={page <= 1} onClick={() => goToPage(page - 1)}>
              Prev
            </button>
            <span style={{ fontSize: '0.9375rem', color: 'var(--color-text-secondary)' }}>
              Page {page} of {totalPages}
            </span>
            <button style={btnSecondary} disabled={page >= totalPages} onClick={() => goToPage(page + 1)}>
              Next
            </button>
          </div>
        )}
      </div>

      {!isLoading && total > 0 && (
        <div style={{ marginTop: '0.75rem', fontSize: '0.8125rem', color: 'var(--color-text-secondary)' }}>
          {total} order{total !== 1 ? 's' : ''} total
        </div>
      )}
    </div>
  )
}
