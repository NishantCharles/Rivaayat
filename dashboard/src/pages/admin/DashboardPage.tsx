import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useAuthStore } from '@/store/auth.store'
import { adminService } from '@/services/admin.service'
import { dashboardService } from '@/services/dashboard.service'
import type { DashboardOverview } from '@/services/dashboard.service'
import { useAccess } from '@/lib/useAccess'
import { statusLabel } from '@/lib/orderStatus'
import { labelType } from '@/lib/ui'
import ListError from '@/components/admin/ListError'
import RevenueChart from './reports/RevenueChart'

const cardStyle: React.CSSProperties = { background: 'white', borderRadius: 'var(--radius-lg)', boxShadow: 'var(--shadow-sm)', padding: '1.25rem', minWidth: 0 }
const sectionTitle: React.CSSProperties = { fontFamily: 'var(--font-heading)', fontSize: '1.125rem', fontWeight: 400, color: 'var(--color-text)', margin: 0 }
const tileLabel: React.CSSProperties = { fontSize: '0.75rem', fontWeight: 600, color: 'var(--color-text-secondary)', ...labelType }
const muted: React.CSSProperties = { fontSize: '0.8125rem', color: 'var(--color-text-secondary)' }
const thStyle: React.CSSProperties = { padding: '0.625rem 0.875rem', background: 'var(--color-surface-raised)', textAlign: 'left', fontSize: '0.75rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap' }
const tdStyle: React.CSSProperties = { padding: '0.625rem 0.875rem', borderBottom: '1px solid var(--color-border)', fontSize: '0.875rem', verticalAlign: 'middle' }
const linkStyle: React.CSSProperties = { fontSize: '0.8125rem', fontWeight: 600, color: 'var(--color-primary)', textDecoration: 'none', whiteSpace: 'nowrap' }

const inr = (n: number) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n)

const when = (iso: string) =>
  new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })

/** A figure that leads somewhere. A zero still shows, quieter, so the grid never shifts. */
function CountTile({ label, value, to, hint, tone }: { label: string; value: number; to: string; hint?: string; tone?: 'warning' }) {
  return (
    <Link
      to={to}
      className="dash-tile"
      style={{ ...cardStyle, display: 'block', textDecoration: 'none', color: 'var(--color-text)', border: '1px solid transparent' }}
    >
      <div style={tileLabel}>{label}</div>
      <div style={{
        fontFamily: 'var(--font-heading)', fontSize: '1.75rem', lineHeight: 1.1, marginTop: '0.375rem',
        color: value === 0 ? 'var(--color-text-muted)' : tone === 'warning' ? 'var(--color-warning)' : 'var(--color-text)',
      }}>
        {value}
      </div>
      {hint && <div style={{ ...muted, marginTop: '0.25rem' }}>{hint}</div>}
    </Link>
  )
}

function SalesBlock({ sales }: { sales: NonNullable<DashboardOverview['sales']> }) {
  const change = sales.week.change
  return (
    <div style={{ ...cardStyle, marginBottom: '1.5rem' }}>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
        <h2 style={sectionTitle}>Sales</h2>
        <Link to="/admin/reports" style={linkStyle}>Full reports →</Link>
      </div>
      <div className="dash-sales">
        <div>
          <div style={tileLabel}>Today</div>
          <div style={{ fontFamily: 'var(--font-heading)', fontSize: '1.625rem', marginTop: '0.25rem' }}>{inr(sales.today.revenue)}</div>
          <div style={muted}>{sales.today.orders} order{sales.today.orders === 1 ? '' : 's'}</div>
        </div>
        <div>
          <div style={tileLabel}>Last 7 days</div>
          <div style={{ fontFamily: 'var(--font-heading)', fontSize: '1.625rem', marginTop: '0.25rem' }}>{inr(sales.week.revenue)}</div>
          <div style={muted}>
            {sales.week.orders} order{sales.week.orders === 1 ? '' : 's'}
            {' · '}
            {change == null ? (
              'no sales the week before'
            ) : (
              <span style={{ fontWeight: 600, color: change > 0 ? 'var(--color-success)' : change < 0 ? 'var(--color-warning)' : 'var(--color-text-secondary)' }}>
                {change > 0 ? '▲' : change < 0 ? '▼' : '—'} {Math.abs(change)}% vs the 7 before
              </span>
            )}
          </div>
        </div>
      </div>
      <p style={{ ...muted, margin: '0.75rem 0 0' }}>
        Revenue per day, last 14 days. Online orders count once paid; cancelled orders never count.
      </p>
      <RevenueChart data={sales.series} />
    </div>
  )
}

/**
 * The admin home page: what needs doing now, then how the shop is doing.
 *
 * Built from one `GET /admin/dashboard`, which leaves out every block the
 * signed-in person's role may not see — a packer gets the order queue, not the
 * revenue. Each figure links to the page where the work is done.
 */
export default function DashboardPage() {
  const { user } = useAuthStore()
  const { can, isAdmin } = useAccess()

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin', 'dashboard', user?.id],
    queryFn: () => dashboardService.overview(),
    // A home page left open all morning should not show the morning's queue.
    refetchInterval: 60_000,
  })

  const { data: staffData } = useQuery({
    // Its own key: the Staff page caches page 1 under ['admin','staff','accounts',1]
    // at 10 a page, and sharing it with this 1-row read showed one staff member there.
    queryKey: ['admin', 'staff', 'accounts', 'count'],
    queryFn: () => adminService.staff.getAccounts(1, 1),
    // Staff accounts are admin-only in the API; a staff user would only get a 403.
    enabled: isAdmin,
  })

  const quickActions = [
    { label: 'Add product',      to: '/admin/products/new', show: can('products.manage') },
    { label: 'All orders',       to: '/admin/orders',       show: can('orders.view') },
    { label: 'Create voucher',   to: '/admin/vouchers',     show: can('vouchers.manage') },
    { label: 'Banners',          to: '/admin/banners',      show: can('banners.manage') },
    { label: 'Homepage layout',  to: '/admin/homepage',     show: can('homepage.manage') },
    { label: 'Staff',            to: '/admin/staff',        show: isAdmin },
  ].filter((a) => a.show)

  const orders = data?.orders
  const attention = data?.attention
  const catalogue = data?.catalogue
  const queues = [
    { label: 'Exchange requests', value: attention?.pendingExchanges, to: '/admin/exchanges', hint: 'waiting for a decision' },
    { label: 'Reviews', value: attention?.pendingReviews, to: '/admin/reviews', hint: 'waiting for moderation' },
    { label: 'Questions', value: attention?.pendingQuestions, to: '/admin/questions', hint: 'waiting for an answer' },
    { label: 'Failed messages', value: attention?.failedNotifications, to: '/admin/notifications', hint: 'last 7 days — retry or check settings', tone: 'warning' as const },
  ].filter((q): q is typeof q & { value: number } => typeof q.value === 'number')

  return (
    <div className="admin-page">
      <style>{`
        .dash-grid  { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(170px, 100%), 1fr)); gap: 1rem; margin-bottom: 1.5rem; }
        .dash-two   { display: grid; grid-template-columns: 3fr 2fr; gap: 1.5rem; margin-bottom: 1.5rem; align-items: start; }
        .dash-sales { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1rem; margin-top: 1rem; }
        .dash-tile:hover, .dash-tile:focus-visible { border-color: var(--color-border) !important; }
        @media (max-width: 1023px) { .dash-two { grid-template-columns: 1fr; } }
        @media (max-width: 479px)  { .dash-sales { grid-template-columns: 1fr; } }
      `}</style>

      <div className="admin-page-header">
        <div>
          <h1 style={{ fontFamily: 'var(--font-heading)', fontSize: '1.75rem', fontWeight: 400, color: 'var(--color-text)', margin: 0 }}>
            Dashboard
          </h1>
          <p style={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)', margin: '0.25rem 0 0' }}>
            Welcome back{user?.name ? `, ${user.name}` : ''}
          </p>
        </div>
      </div>

      {isError ? (
        <div style={cardStyle}><ListError error={error} onRetry={() => void refetch()} /></div>
      ) : isLoading || !data ? (
        <div style={{ ...cardStyle, textAlign: 'center', color: 'var(--color-text-secondary)', padding: '3rem' }}>
          Loading dashboard...
        </div>
      ) : (
        <>
          {orders && (
            <>
              <h2 style={{ ...sectionTitle, marginBottom: '0.75rem' }}>Orders to act on</h2>
              <div className="dash-grid">
                <CountTile label="To confirm" value={orders.toConfirm} to="/admin/orders?status=placed" hint="placed, paid or COD" />
                <CountTile label="Awaiting payment" value={orders.awaitingPayment} to="/admin/orders?status=placed" hint="online, not paid yet" tone="warning" />
                <CountTile label="Confirmed" value={orders.confirmed} to="/admin/orders?status=confirmed" />
                <CountTile label="In production" value={orders.inProduction} to="/admin/orders?status=in_production" />
                <CountTile label="Ready to dispatch" value={orders.readyToDispatch} to="/admin/orders?status=ready_to_dispatch" />
                <CountTile label="On hold" value={orders.onHold} to="/admin/orders?status=hold" tone="warning" />
              </div>
            </>
          )}

          {queues.length > 0 && (
            <>
              <h2 style={{ ...sectionTitle, marginBottom: '0.75rem' }}>Waiting on someone</h2>
              <div className="dash-grid">
                {queues.map((q) => <CountTile key={q.to} label={q.label} value={q.value} to={q.to} hint={q.hint} tone={q.tone} />)}
              </div>
            </>
          )}

          {data.sales && <SalesBlock sales={data.sales} />}

          {(orders || catalogue) && (
            <div className="dash-two">
              {orders && (
                <div style={{ ...cardStyle, padding: 0, overflow: 'hidden' }}>
                  <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: '1rem', padding: '1.25rem 1.25rem 0.75rem' }}>
                    <h2 style={sectionTitle}>Latest orders</h2>
                    <Link to="/admin/orders" style={linkStyle}>All orders →</Link>
                  </div>
                  {orders.recent.length === 0 ? (
                    <p style={{ ...muted, padding: '0 1.25rem 1.25rem', margin: 0 }}>No orders yet.</p>
                  ) : (
                    <div style={{ overflowX: 'auto' }}>
                      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                        <thead>
                          <tr>
                            <th style={thStyle}>Order</th>
                            <th style={thStyle}>Customer</th>
                            <th style={thStyle}>Status</th>
                            <th style={{ ...thStyle, textAlign: 'right' }}>Total</th>
                          </tr>
                        </thead>
                        <tbody>
                          {orders.recent.map((o) => (
                            <tr key={o.id}>
                              <td style={tdStyle}>
                                <Link to={`/admin/orders/${o.id}`} style={{ ...linkStyle, fontWeight: 600 }}>{o.orderNumber}</Link>
                                <div style={muted}>{when(o.createdAt)}</div>
                              </td>
                              <td style={{ ...tdStyle, maxWidth: '14rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                {o.customer || '—'}
                              </td>
                              <td style={{ ...tdStyle, whiteSpace: 'nowrap' }}>
                                {o.awaitingPayment ? 'Awaiting payment' : statusLabel(o.status)}
                              </td>
                              <td style={{ ...tdStyle, textAlign: 'right', fontWeight: 600, whiteSpace: 'nowrap' }}>{inr(o.total)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {catalogue && (
                <div style={cardStyle}>
                  <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: '1rem' }}>
                    <h2 style={sectionTitle}>Catalogue</h2>
                    <Link to="/admin/products" style={linkStyle}>Products →</Link>
                  </div>
                  <p style={{ ...muted, margin: '0.5rem 0 1rem' }}>
                    {catalogue.published} published · {catalogue.draft} draft
                  </p>
                  <div style={tileLabel}>
                    Running low (≤ {catalogue.lowStock.threshold} left)
                    {catalogue.lowStock.count > catalogue.lowStock.items.length && ` · ${catalogue.lowStock.count} sizes in all`}
                  </div>
                  {catalogue.lowStock.items.length === 0 ? (
                    <p style={{ ...muted, margin: '0.5rem 0 0' }}>Every size on sale has stock.</p>
                  ) : (
                    <ul style={{ listStyle: 'none', margin: '0.5rem 0 0', padding: 0 }}>
                      {catalogue.lowStock.items.map((v) => (
                        <li key={v.sku} style={{ display: 'flex', justifyContent: 'space-between', gap: '0.75rem', padding: '0.5rem 0', borderTop: '1px solid var(--color-border)', fontSize: '0.875rem' }}>
                          <Link to={`/admin/products/${v.productId}/edit`} style={{ color: 'var(--color-text)', textDecoration: 'none', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {v.productName}
                            <span style={muted}> · {[v.size, v.colour].filter(Boolean).join(' / ') || v.sku}</span>
                          </Link>
                          <span style={{ fontWeight: 600, whiteSpace: 'nowrap', color: v.stock === 0 ? 'var(--color-warning)' : 'var(--color-text)' }}>
                            {v.stock === 0 ? 'Sold out' : `${v.stock} left`}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          )}

          {!orders && !data.sales && !catalogue && queues.length === 0 && (
            <div style={{ ...cardStyle, marginBottom: '1.5rem', color: 'var(--color-text-secondary)', fontSize: '0.9375rem' }}>
              Your role has no dashboard figures. Use the menu for the areas you work in.
            </div>
          )}
        </>
      )}

      {(quickActions.length > 0 || isAdmin) && (
        <>
          <h2 style={{ ...sectionTitle, marginBottom: '0.75rem' }}>Quick actions</h2>
          <div className="dash-grid">
            {quickActions.map((a) => (
              <Link
                key={a.to}
                to={a.to}
                className="dash-tile"
                style={{ ...cardStyle, display: 'block', textAlign: 'center', textDecoration: 'none', color: 'var(--color-text)', fontWeight: 600, fontSize: '0.9375rem', border: '1px solid transparent' }}
              >
                {a.label}
                {a.to === '/admin/staff' && staffData && (
                  <div style={{ ...muted, fontWeight: 400, marginTop: '0.25rem' }}>{staffData.total} staff account{staffData.total === 1 ? '' : 's'}</div>
                )}
              </Link>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
