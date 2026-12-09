import { useState, type FormEvent } from 'react'
import { useQuery } from '@tanstack/react-query'
import { adminService } from '@/services/admin.service'
import { downloadCsv } from '@/lib/download'
import Pagination from '@/components/admin/Pagination'
import { btnType, labelType } from '@/lib/ui'
import ListError from '@/components/admin/ListError'

const cardStyle: React.CSSProperties = { background: 'white', borderRadius: 'var(--radius-lg)', boxShadow: 'var(--shadow-sm)', overflow: 'hidden', marginBottom: '1.5rem' }
const inputStyle: React.CSSProperties = { width: '100%', padding: '0.625rem 0.75rem', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)', fontSize: '0.9375rem', outline: 'none', fontFamily: 'var(--font-body)', boxSizing: 'border-box', background: 'white', minHeight: '2.75rem' }
const labelStyle: React.CSSProperties = { fontSize: '0.8125rem', fontWeight: 600, color: 'var(--color-text)', marginBottom: '0.375rem', display: 'block', ...labelType }
const btnPrimary: React.CSSProperties = { background: 'var(--color-primary)', color: 'white', padding: '0.625rem 1.25rem', borderRadius: 'var(--radius-md)', fontWeight: 600, border: 'none', cursor: 'pointer', fontSize: '0.9375rem', fontFamily: 'var(--font-body)', minHeight: '2.75rem', ...btnType }
const btnSecondary: React.CSSProperties = { background: 'transparent', color: 'var(--color-text)', padding: '0.625rem 1.25rem', borderRadius: 'var(--radius-md)', fontWeight: 600, border: '1px solid var(--color-border)', cursor: 'pointer', fontSize: '0.9375rem', fontFamily: 'var(--font-body)', minHeight: '2.75rem', ...btnType }
const thStyle: React.CSSProperties = { padding: '0.75rem 1rem', background: 'var(--color-surface-raised)', textAlign: 'left', fontSize: '0.8125rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap' }
const tdStyle: React.CSSProperties = { padding: '0.75rem 1rem', borderBottom: '1px solid var(--color-border)', fontSize: '0.9375rem', verticalAlign: 'middle' }

const btnExport: React.CSSProperties = { background: 'transparent', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)', padding: '0.625rem 1rem', fontSize: '0.875rem', fontWeight: 600, cursor: 'pointer', fontFamily: 'var(--font-body)', color: 'var(--color-text)', minHeight: '2.75rem', whiteSpace: 'nowrap', ...btnType }

const LIMIT = 20

const inr = (n: number) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n)

const ROLE_STYLES: Record<string, { bg: string; color: string }> = {
  admin: { bg: 'var(--color-success-bg)', color: 'var(--color-success)' },
  staff: { bg: 'var(--color-indigo-bg)', color: 'var(--color-indigo)' },
  customer: { bg: 'var(--color-surface-raised)', color: 'var(--color-text-secondary)' },
}

/**
 * Everyone with an account, with their order count and lifetime spend.
 *
 * The totals are joined in SQL by the API, not counted here — the point of the
 * page is to find the customers worth knowing about, which means sorting and
 * filtering have to work across all of them, not just the current page.
 *
 * Read-only. Promoting someone to staff lives on the Staff page, and editing a
 * customer's details is not something an admin should be doing behind their
 * back.
 */
export default function AdminCustomersPage() {
  const [page, setPage] = useState(1)
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [role, setRole] = useState('')

  const { data, isLoading, isError, error: loadError, refetch } = useQuery({
    queryKey: ['admin', 'customers', page, search, role],
    queryFn: () => adminService.customers.getAll({
      page,
      limit: LIMIT,
      ...(search ? { search } : {}),
      ...(role ? { role } : {}),
    }),
    placeholderData: (prev) => prev,
  })

  const customers = data?.items ?? []
  const total = data?.total ?? 0
  const totalPages = data?.totalPages ?? 1

  function handleSearch(e: FormEvent) {
    e.preventDefault()
    setSearch(searchInput.trim())
    setPage(1)
  }

  // Resets the search box and the role filter together, back to every account.
  function clearFilters() {
    setSearchInput('')
    setSearch('')
    setRole('')
    setPage(1)
  }

  return (
    <div className="admin-page">
      <style>{`
        @media (max-width: 767px) {
          .cust-filters { grid-template-columns: 1fr !important; }
        }
      `}</style>

      <div className="admin-page-header">
        <div>
          <h1 style={{ fontFamily: 'var(--font-heading)', fontSize: '1.75rem', fontWeight: 400, color: 'var(--color-text)', margin: 0 }}>Customers</h1>
          <p style={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)', margin: '0.25rem 0 0' }}>
            {total} account{total === 1 ? '' : 's'}, with what each has ordered.
          </p>
        </div>
        <button
          style={btnExport}
          onClick={() => downloadCsv('/users/admin/export', {
            ...(search ? { search } : {}),
            ...(role ? { role } : {}),
          }, 'customers')}
        >
          Export CSV
        </button>
      </div>

      <div style={{ ...cardStyle, padding: '1.25rem', marginBottom: '1.25rem' }}>
        <form onSubmit={handleSearch} className="cust-filters" style={{ display: 'grid', gridTemplateColumns: '2fr 1fr auto', gap: '1rem', alignItems: 'end' }}>
          <div>
            <label style={labelStyle}>Search</label>
            <input
              style={inputStyle}
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Name, email or phone"
            />
          </div>
          <div>
            <label style={labelStyle}>Role</label>
            <select
              style={inputStyle}
              value={role}
              onChange={(e) => { setRole(e.target.value); setPage(1) }}
            >
              <option value="">All roles</option>
              <option value="customer">Customer</option>
              <option value="staff">Staff</option>
              <option value="admin">Admin</option>
            </select>
          </div>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button type="submit" style={btnPrimary}>Search</button>
            {(searchInput || search || role) && (
              <button type="button" style={btnSecondary} onClick={clearFilters}>Clear</button>
            )}
          </div>
        </form>
      </div>

      <div style={cardStyle}>
        {isError ? (
          <ListError error={loadError} onRetry={() => void refetch()} />
        ) : isLoading ? (
          <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--color-text-secondary)' }}>Loading customers...</div>
        ) : customers.length === 0 ? (
          <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--color-text-secondary)' }}>
            {search || role ? 'No accounts match those filters.' : 'No accounts yet.'}
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  <th style={thStyle}>Name</th>
                  <th style={thStyle}>Contact</th>
                  <th style={thStyle}>Role</th>
                  <th style={thStyle}>Orders</th>
                  <th style={thStyle}>Spent</th>
                  <th style={thStyle}>Last order</th>
                  <th style={thStyle}>Joined</th>
                </tr>
              </thead>
              <tbody>
                {customers.map((cust) => (
                  <tr key={cust.id}>
                    <td style={{ ...tdStyle, fontWeight: 600 }}>
                      {cust.name || <span style={{ color: 'var(--color-text-secondary)', fontWeight: 400 }}>—</span>}
                      {!cust.isActive && (
                        <span style={{ marginLeft: '0.5rem', fontSize: '0.6875rem', fontWeight: 500, padding: '0.0625rem 0.4rem', borderRadius: '999px', background: 'var(--color-error-bg)', color: 'var(--color-error)' }}>
                          deactivated
                        </span>
                      )}
                    </td>
                    <td style={{ ...tdStyle, fontSize: '0.875rem', color: 'var(--color-text-secondary)' }}>
                      <div>{cust.email}</div>
                      {cust.phone && <div style={{ fontSize: '0.8125rem' }}>{cust.phone}</div>}
                    </td>
                    <td style={tdStyle}>
                      <span style={{
                        fontSize: '0.75rem',
                        fontWeight: 600,
                        padding: '0.125rem 0.5rem',
                        borderRadius: '999px',
                        ...(ROLE_STYLES[cust.role] ?? ROLE_STYLES.customer),
                      }}>
                        {cust.role}
                      </span>
                    </td>
                    <td style={tdStyle}>{cust.orderCount}</td>
                    <td style={{ ...tdStyle, fontWeight: cust.totalSpent > 0 ? 600 : 400 }}>
                      {cust.totalSpent > 0 ? inr(cust.totalSpent) : '—'}
                    </td>
                    <td style={{ ...tdStyle, fontSize: '0.8125rem', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap' }}>
                      {cust.lastOrderAt ? new Date(cust.lastOrderAt).toLocaleDateString('en-IN') : '—'}
                    </td>
                    <td style={{ ...tdStyle, fontSize: '0.8125rem', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap' }}>
                      {new Date(cust.createdAt).toLocaleDateString('en-IN')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Pagination page={page} totalPages={totalPages} total={total} limit={LIMIT} onPageChange={setPage} />

    </div>
  )
}
