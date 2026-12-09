import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { reportService } from '@/services/report.service'
import type { Metric } from '@/services/report.service'
import RevenueChart from './RevenueChart'
import { downloadCsv } from '@/lib/download'
import { btnType, labelType } from '@/lib/ui'
import { statusLabel } from '@/lib/orderStatus'
import ListError from '@/components/admin/ListError'

const cardStyle: React.CSSProperties = { background: 'white', borderRadius: 'var(--radius-lg)', boxShadow: 'var(--shadow-sm)', padding: '1.25rem', marginBottom: '1.5rem' }
const inputStyle: React.CSSProperties = { width: '100%', padding: '0.5rem 0.625rem', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)', fontSize: '0.875rem', outline: 'none', fontFamily: 'var(--font-body)', boxSizing: 'border-box', background: 'white', minHeight: '2.75rem' }
const labelStyle: React.CSSProperties = { fontSize: '0.75rem', fontWeight: 600, color: 'var(--color-text-secondary)', marginBottom: '0.25rem', display: 'block', ...labelType }
const chipStyle = (on: boolean): React.CSSProperties => ({
  padding: '0.5rem 0.875rem', borderRadius: '999px', fontSize: '0.8125rem', fontWeight: 600, cursor: 'pointer',
  fontFamily: 'var(--font-body)', minHeight: '2.75rem',
  border: `1px solid ${on ? 'var(--color-primary)' : 'var(--color-border)'}`,
  background: on ? 'var(--color-primary)' : 'transparent',
  color: on ? 'white' : 'var(--color-text)',
})
const thStyle: React.CSSProperties = { padding: '0.625rem 0.875rem', background: 'var(--color-surface-raised)', textAlign: 'left', fontSize: '0.75rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap' }
const tdStyle: React.CSSProperties = { padding: '0.625rem 0.875rem', borderBottom: '1px solid var(--color-border)', fontSize: '0.875rem', verticalAlign: 'middle' }
const sectionTitle: React.CSSProperties = { fontFamily: 'var(--font-heading)', fontSize: '1.125rem', fontWeight: 400, color: 'var(--color-text)', margin: '0 0 0.75rem' }

const inr = (n: number) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n)

/** YYYY-MM-DD for a day offset from today, in local time — never via toISOString. */
function dayOffset(days: number) {
  const d = new Date()
  d.setDate(d.getDate() - days)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const btnExport: React.CSSProperties = { background: 'transparent', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)', padding: '0.375rem 0.75rem', fontSize: '0.8125rem', fontWeight: 600, cursor: 'pointer', fontFamily: 'var(--font-body)', color: 'var(--color-text)', minHeight: '2.25rem', whiteSpace: 'nowrap', ...btnType }

const PRESETS = [
  { label: '7 days', days: 6 },
  { label: '30 days', days: 29 },
  { label: '90 days', days: 89 },
  { label: '1 year', days: 364 },
]

/** A headline figure with its change against the period before. */
function StatTile({ label, value, metric, hint }: {
  label: string; value: string; metric?: Metric; hint?: string
}) {
  // `== null` on purpose: change is null when there is no baseline, and
  // undefined when the tile carries no metric at all. Both mean "no comparison".
  const change = metric?.change
  const up = change != null && change > 0
  const flat = change === 0

  return (
    <div style={{ background: 'white', borderRadius: 'var(--radius-lg)', boxShadow: 'var(--shadow-sm)', padding: '1rem 1.125rem' }}>
      <div style={{ fontSize: '0.75rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--color-text-secondary)' }}>
        {label}
      </div>
      <div style={{ fontFamily: 'var(--font-heading)', fontSize: '1.625rem', fontWeight: 400, color: 'var(--color-text)', marginTop: '0.375rem', lineHeight: 1.1 }}>
        {value}
      </div>
      {metric && (
        <div style={{ fontSize: '0.75rem', marginTop: '0.375rem', color: 'var(--color-text-secondary)' }}>
          {change == null ? (
            // "up ∞%" from a zero baseline is meaningless. Kept short: it lands
            // on every tile at once whenever the previous period was empty.
            <span>no prior period</span>
          ) : (
            <>
              <span style={{ fontWeight: 600, color: flat ? 'var(--color-text-secondary)' : up ? 'var(--color-success)' : 'var(--color-warning)' }}>
                {up ? '▲' : flat ? '—' : '▼'} {Math.abs(change)}%
              </span>{' '}
              vs previous
            </>
          )}
        </div>
      )}
      {hint && <div style={{ fontSize: '0.75rem', marginTop: '0.375rem', color: 'var(--color-text-secondary)' }}>{hint}</div>}
    </div>
  )
}

/**
 * Sales, product, customer and offer reporting.
 *
 * Only two things are charted — daily revenue and top products by revenue.
 * Everything else is a table, because a table is what someone actually reads a
 * status breakdown or a discount cost out of. Each chart carries a single
 * series, so no legend is needed and no categorical palette is involved.
 */
export default function AdminReportsPage() {
  const [preset, setPreset] = useState<number | null>(29)
  const [from, setFrom] = useState(dayOffset(29))
  const [to, setTo] = useState(dayOffset(0))

  const range = { from, to }
  const q = { queryKey: ['admin', 'reports', from, to] as const }

  const { data: summary, isLoading, isError, error, refetch } = useQuery({ ...q, queryKey: [...q.queryKey, 'summary'], queryFn: () => reportService.summary(range) })
  const { data: sales = [] } = useQuery({ ...q, queryKey: [...q.queryKey, 'sales'], queryFn: () => reportService.salesOverTime(range) })
  const { data: products = [] } = useQuery({ ...q, queryKey: [...q.queryKey, 'products'], queryFn: () => reportService.topProducts(range) })
  const { data: customers = [] } = useQuery({ ...q, queryKey: [...q.queryKey, 'customers'], queryFn: () => reportService.topCustomers(range) })
  const { data: statuses = [] } = useQuery({ ...q, queryKey: [...q.queryKey, 'status'], queryFn: () => reportService.orderStatus(range) })
  const { data: offers } = useQuery({ ...q, queryKey: [...q.queryKey, 'offers'], queryFn: () => reportService.offers(range) })

  function applyPreset(days: number) {
    setPreset(days)
    setFrom(dayOffset(days))
    setTo(dayOffset(0))
  }

  const productPeak = Math.max(...products.map((p) => p.revenue), 0)
  const statusPeak = Math.max(...statuses.map((s) => s.orders), 0)
  const allOffers = [...(offers?.vouchers ?? []), ...(offers?.directDiscounts ?? [])]

  return (
    <div className="admin-page">
      <style>{`
        .rep-tiles { display: grid; grid-template-columns: repeat(4, 1fr); gap: 1rem; margin-bottom: 1.5rem; }
        .rep-two   { display: grid; grid-template-columns: 1fr 1fr; gap: 1.5rem; }
        .rep-range { display: flex; gap: 0.5rem; align-items: end; flex-wrap: wrap; }
        @media (max-width: 1023px) { .rep-tiles { grid-template-columns: repeat(2, 1fr); } .rep-two { grid-template-columns: 1fr; } }
        @media (max-width: 767px)  { .rep-tiles { grid-template-columns: 1fr; } }
      `}</style>

      <div className="admin-page-header">
        <div>
          <h1 style={{ fontFamily: 'var(--font-heading)', fontSize: '1.75rem', fontWeight: 400, color: 'var(--color-text)', margin: 0 }}>Reports</h1>
          <p style={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)', margin: '0.25rem 0 0' }}>
            {summary
              ? `${summary.range.from} to ${summary.range.to} · compared with ${summary.previousRange.from} to ${summary.previousRange.to}`
              : 'Sales, products, customers and offers'}
          </p>
        </div>
      </div>

      {/* Filters in one row, above everything they affect */}
      <div style={{ ...cardStyle, marginBottom: '1.25rem' }}>
        <div className="rep-range">
          {PRESETS.map((p) => (
            <button key={p.days} style={chipStyle(preset === p.days)} onClick={() => applyPreset(p.days)}>
              {p.label}
            </button>
          ))}
          <div style={{ width: '1px', alignSelf: 'stretch', background: 'var(--color-border)', margin: '0 0.25rem' }} />
          <div>
            <label style={labelStyle}>From</label>
            <input type="date" style={inputStyle} value={from} max={to} onChange={(e) => { setFrom(e.target.value); setPreset(null) }} />
          </div>
          <div>
            <label style={labelStyle}>To</label>
            <input type="date" style={inputStyle} value={to} min={from} onChange={(e) => { setTo(e.target.value); setPreset(null) }} />
          </div>
        </div>
      </div>

      {isError ? (
        <div style={cardStyle}><ListError error={error} onRetry={() => void refetch()} /></div>
      ) : isLoading || !summary ? (
        <div style={{ ...cardStyle, textAlign: 'center', color: 'var(--color-text-secondary)', padding: '3rem' }}>
          Loading reports...
        </div>
      ) : (
        <>
          <div className="rep-tiles">
            <StatTile label="Revenue" value={inr(summary.revenue.value)} metric={summary.revenue} />
            <StatTile label="Orders" value={String(summary.orders.value)} metric={summary.orders} />
            <StatTile label="Average order" value={inr(summary.averageOrderValue.value)} metric={summary.averageOrderValue} />
            <StatTile label="Units sold" value={String(summary.unitsSold)} hint={`${summary.newCustomers} new customer${summary.newCustomers === 1 ? '' : 's'}`} />
          </div>

          <div className="rep-tiles">
            <StatTile label="Discount given" value={inr(summary.discountGiven)} hint="vouchers and automatic discounts" />
            <StatTile label="Shipping collected" value={inr(summary.shippingCollected)} />
            <StatTile
              label="Cancelled"
              value={String(summary.cancelled.orders)}
              hint={summary.awaitingPayment?.orders
                ? `${inr(summary.cancelled.value)} not counted · ${summary.awaitingPayment.orders} online order${summary.awaitingPayment.orders === 1 ? '' : 's'} (${inr(summary.awaitingPayment.value)}) awaiting payment, not counted either`
                : `${inr(summary.cancelled.value)} not counted as revenue`}
            />
            <StatTile
              label="Revenue per day"
              value={inr(summary.range.days ? summary.revenue.value / summary.range.days : 0)}
              hint={`over ${summary.range.days} days`}
            />
          </div>

          <div style={cardStyle}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem' }}>
              <h2 style={sectionTitle}>Revenue per day</h2>
              <button style={btnExport} onClick={() => downloadCsv('/admin/reports/export', { report: 'sales', from, to }, 'sales-by-day')}>
                Export CSV
              </button>
            </div>
            {sales.length === 0 ? (
              <p style={{ color: 'var(--color-text-secondary)', fontSize: '0.875rem' }}>No orders in this period.</p>
            ) : (
              <RevenueChart data={sales} />
            )}
          </div>

          <div className="rep-two">
            <div style={cardStyle}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem' }}>
                <h2 style={sectionTitle}>Top products by revenue</h2>
                <button style={btnExport} onClick={() => downloadCsv('/admin/reports/export', { report: 'products', from, to }, 'top-products')}>
                  Export
                </button>
              </div>
              {products.length === 0 ? (
                <p style={{ color: 'var(--color-text-secondary)', fontSize: '0.875rem' }}>Nothing sold in this period.</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  {products.map((p) => (
                    <div key={p.id}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', fontSize: '0.875rem', marginBottom: '0.25rem' }}>
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {p.name}
                          <span style={{ color: 'var(--color-text-muted)', fontSize: '0.8125rem' }}> · {p.units} sold</span>
                        </span>
                        <span style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>{inr(p.revenue)}</span>
                      </div>
                      <div style={{ height: '8px', background: 'var(--color-surface-raised)', borderRadius: '4px', overflow: 'hidden' }}>
                        <div style={{
                          width: `${productPeak ? (p.revenue / productPeak) * 100 : 0}%`,
                          height: '100%',
                          background: 'var(--color-primary-light)',
                          borderRadius: '4px',
                        }} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div style={cardStyle}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem' }}>
                <h2 style={sectionTitle}>Orders by status</h2>
                <button style={btnExport} onClick={() => downloadCsv('/admin/reports/export', { report: 'status', from, to }, 'orders-by-status')}>
                  Export
                </button>
              </div>
              {statuses.length === 0 ? (
                <p style={{ color: 'var(--color-text-secondary)', fontSize: '0.875rem' }}>No orders in this period.</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  {statuses.map((s) => (
                    <div key={s.status}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', fontSize: '0.875rem', marginBottom: '0.25rem' }}>
                        <span>{statusLabel(s.status)}</span>
                        <span style={{ fontWeight: 600 }}>
                          {s.orders} <span style={{ fontWeight: 400, color: 'var(--color-text-muted)' }}>· {inr(s.value)}</span>
                        </span>
                      </div>
                      <div style={{ height: '8px', background: 'var(--color-surface-raised)', borderRadius: '4px', overflow: 'hidden' }}>
                        <div style={{
                          width: `${statusPeak ? (s.orders / statusPeak) * 100 : 0}%`,
                          height: '100%',
                          // Cancelled (and an unpaid online order) is a state, not a series — it wears the
                          // warning ink so it never reads as ordinary revenue
                          background: s.status === 'cancelled' || s.status === 'awaiting_payment' ? 'var(--color-emphasis)' : 'var(--color-primary-light)',
                          borderRadius: '4px',
                        }} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="rep-two">
            <div style={{ ...cardStyle, padding: 0, overflow: 'hidden' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem', padding: '1.25rem 1.25rem 0' }}>
                <h2 style={{ ...sectionTitle, margin: '0 0 0.75rem' }}>Top customers</h2>
                <button style={btnExport} onClick={() => downloadCsv('/admin/reports/export', { report: 'customers', from, to }, 'top-customers')}>
                  Export
                </button>
              </div>
              {customers.length === 0 ? (
                <p style={{ color: 'var(--color-text-secondary)', fontSize: '0.875rem', padding: '0 1.25rem 1.25rem' }}>No orders in this period.</p>
              ) : (
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                    <thead>
                      <tr>
                        <th style={thStyle}>Customer</th>
                        <th style={thStyle}>Orders</th>
                        <th style={thStyle}>Spent</th>
                      </tr>
                    </thead>
                    <tbody>
                      {customers.map((c) => (
                        <tr key={c.id}>
                          <td style={tdStyle}>
                            <div style={{ fontWeight: 600 }}>{c.name || '—'}</div>
                            <div style={{ fontSize: '0.8125rem', color: 'var(--color-text-secondary)' }}>{c.email}</div>
                          </td>
                          <td style={tdStyle}>{c.orders}</td>
                          <td style={{ ...tdStyle, fontWeight: 600 }}>{inr(c.spent)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div style={{ ...cardStyle, padding: 0, overflow: 'hidden' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem', padding: '1.25rem 1.25rem 0' }}>
                <h2 style={{ ...sectionTitle, margin: '0 0 0.75rem' }}>Offers</h2>
                <button style={btnExport} onClick={() => downloadCsv('/admin/reports/export', { report: 'offers', from, to }, 'offers')}>
                  Export
                </button>
              </div>
              {allOffers.length === 0 ? (
                <p style={{ color: 'var(--color-text-secondary)', fontSize: '0.875rem', padding: '0 1.25rem 1.25rem' }}>
                  No voucher or automatic discount was applied in this period.
                </p>
              ) : (
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                    <thead>
                      <tr>
                        <th style={thStyle}>Offer</th>
                        <th style={thStyle}>Used</th>
                        <th style={thStyle}>Discount given</th>
                      </tr>
                    </thead>
                    <tbody>
                      {allOffers.map((o) => (
                        <tr key={o.id}>
                          <td style={tdStyle}>
                            <span style={{ fontWeight: 600 }}>{o.name}</span>
                            <span style={{
                              marginLeft: '0.5rem', fontSize: '0.6875rem', fontWeight: 600,
                              padding: '0.0625rem 0.4rem', borderRadius: '999px',
                              background: 'var(--color-surface-raised)', color: 'var(--color-text-secondary)',
                            }}>
                              {o.kind === 'voucher' ? 'code' : 'automatic'}
                            </span>
                          </td>
                          <td style={tdStyle}>{o.timesUsed}</td>
                          <td style={{ ...tdStyle, fontWeight: 600 }}>{inr(o.discountGiven)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  )
}
