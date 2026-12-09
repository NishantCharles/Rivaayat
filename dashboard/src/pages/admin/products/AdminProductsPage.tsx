import { useState } from 'react'
import { Link } from 'react-router'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { adminService } from '@/services/admin.service'
import { getErrorMessage } from '@/lib/error'
import ConfirmModal from '@/components/admin/ConfirmModal'
import { btnType } from '@/lib/ui'
import { usePageClamp } from '@/lib/usePageClamp'
import ListError from '@/components/admin/ListError'

const cardStyle = { background: 'white', borderRadius: 'var(--radius-lg)', boxShadow: 'var(--shadow-sm)', overflow: 'hidden' }
const btnPrimary = { background: 'var(--color-primary)', color: 'white', padding: '0.625rem 1.25rem', borderRadius: 'var(--radius-md)', fontWeight: 600, border: 'none', cursor: 'pointer', fontSize: '0.9375rem', fontFamily: 'var(--font-body)', textDecoration: 'none', display: 'inline-block', ...btnType }
const btnSecondary = { background: 'transparent', color: 'var(--color-text)', padding: '0.625rem 1.25rem', borderRadius: 'var(--radius-md)', fontWeight: 600, border: '1px solid var(--color-border)', cursor: 'pointer', fontSize: '0.9375rem', fontFamily: 'var(--font-body)', ...btnType }
const btnDanger = { background: 'var(--color-error)', color: 'white', padding: '0.5rem 0.875rem', borderRadius: 'var(--radius-md)', fontWeight: 600, border: 'none', cursor: 'pointer', fontSize: '0.8125rem', fontFamily: 'var(--font-body)', ...btnType }
const inputStyle = { width: '100%', padding: '0.625rem 0.75rem', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)', fontSize: '0.9375rem', outline: 'none', fontFamily: 'var(--font-body)', boxSizing: 'border-box' as const, background: 'white' }

function statusBadge(isActive: boolean) {
  return {
    display: 'inline-block',
    padding: '0.2rem 0.5rem',
    borderRadius: 'var(--radius-full)',
    fontSize: '0.6875rem',
    fontWeight: 700,
    letterSpacing: '0.05em',
    textTransform: 'uppercase' as const,
    background: isActive ? 'var(--color-success-bg)' : 'var(--color-surface-raised)',
    color: isActive ? 'var(--color-success)' : 'var(--color-text-muted)',
  }
}

export default function AdminProductsPage() {
  const [page, setPage] = useState(1)
  const [confirmTarget, setConfirmTarget] = useState<{ id: string; name: string; status: string } | null>(null)
  const [search, setSearch] = useState('')
  const [searchInput, setSearchInput] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const limit = 20

  const queryClient = useQueryClient()

  const params: Record<string, string | number> = { page, limit }
  if (search) params.search = search
  if (statusFilter !== '') params.status = statusFilter

  const { data, isLoading, isError, error: loadError, refetch } = useQuery({
    queryKey: ['admin', 'products', page, search, statusFilter],
    queryFn: () => adminService.products.getAll(params),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => adminService.products.remove(id),
    onSuccess: () => {
      setConfirmTarget(null)
      queryClient.invalidateQueries({ queryKey: ['admin', 'products'] })
    },
  })

  // A product that has been ordered or sits in a customer's bag cannot be
  // deleted (the API answers 409: invoices keep their product). The popup then
  // offers what the message asks for — Archive — instead of a Delete that can
  // only fail again.
  const archiveMutation = useMutation({
    mutationFn: (id: string) => adminService.products.update(id, { status: 'archived' }),
    onSuccess: () => {
      setConfirmTarget(null)
      deleteMutation.reset()
      queryClient.invalidateQueries({ queryKey: ['admin', 'products'] })
    },
  })
  const deleteBlocked = (deleteMutation.error as { response?: { status?: number } } | null)?.response?.status === 409
  const alreadyArchived = confirmTarget?.status === 'archived'

  function handleDelete(id: string, name: string, status: string) {
    setConfirmTarget({ id, name, status })
  }

  function closeConfirm() {
    setConfirmTarget(null)
    deleteMutation.reset()
    archiveMutation.reset()
  }

  function handleSearch(e: React.FormEvent) {
    e.preventDefault()
    setSearch(searchInput)
    setPage(1)
  }

  const products = data?.items ?? []
  const total = data?.total ?? 0
  const totalPages = data?.totalPages ?? 1
  // The pager is hidden while the list is empty, so the clamp is called here.
  usePageClamp(page, totalPages, total, setPage)

  return (
    <div className="admin-page">
      {deleteBlocked ? (
        <ConfirmModal
          isOpen={!!confirmTarget}
          tone="primary"
          title={alreadyArchived ? 'Product Cannot Be Deleted' : 'Archive Product Instead'}
          message={alreadyArchived
            ? `"${confirmTarget?.name}" has been ordered or is in a customer's bag, so it is kept for their invoices. It is already archived, so customers no longer see it.`
            : `"${confirmTarget?.name}" has been ordered or is in a customer's bag, so it cannot be deleted — invoices keep their product. Archive it instead: it disappears from the storefront and stays here for your records.`}
          confirmLabel="Archive Product"
          pendingLabel="Archiving…"
          cancelLabel={alreadyArchived ? 'Close' : 'Cancel'}
          onConfirm={alreadyArchived ? undefined : () => archiveMutation.mutate(confirmTarget!.id)}
          onCancel={closeConfirm}
          isPending={archiveMutation.isPending}
          error={archiveMutation.isError ? getErrorMessage(archiveMutation.error) : undefined}
        />
      ) : (
        <ConfirmModal
          isOpen={!!confirmTarget}
          title="Delete Product"
          message={`Are you sure you want to delete "${confirmTarget?.name}"? This action cannot be undone.`}
          onConfirm={() => deleteMutation.mutate(confirmTarget!.id)}
          onCancel={closeConfirm}
          isPending={deleteMutation.isPending}
          error={deleteMutation.isError ? getErrorMessage(deleteMutation.error) : undefined}
        />
      )}

      <div className="admin-page-header">
        <h1 style={{ fontFamily: 'var(--font-heading)', fontSize: '1.75rem', fontWeight: 400, color: 'var(--color-text)', margin: 0 }}>
          Products
        </h1>
        <Link to="/admin/products/new" style={btnPrimary}>
          Add Product
        </Link>
      </div>

      <form onSubmit={handleSearch} style={{ display: 'flex', gap: '1rem', marginBottom: '1.5rem', flexWrap: 'wrap' }}>
        <input
          style={{ ...inputStyle, flex: 1, minWidth: '200px' }}
          placeholder="Search products..."
          value={searchInput}
          onChange={e => setSearchInput(e.target.value)}
        />
        <select
          style={{
            ...inputStyle,
            width: 'auto',
            minWidth: '140px',
            appearance: 'none',
            WebkitAppearance: 'none',
            backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='14' height='14' viewBox='0 0 24 24' fill='none' stroke='%23561C24' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'/%3E%3C/svg%3E")`,
            backgroundRepeat: 'no-repeat',
            backgroundPosition: 'right 0.75rem center',
            paddingRight: '2.25rem',
            cursor: 'pointer',
            color: 'var(--color-text)',
            fontWeight: statusFilter ? 600 : 400,
          }}
          value={statusFilter}
          onChange={e => { setStatusFilter(e.target.value); setPage(1) }}
        >
          <option value="">All Status</option>
          <option value="published">Published</option>
          <option value="draft">Draft</option>
          <option value="archived">Archived</option>
        </select>
        <button type="submit" style={btnSecondary}>Search</button>
        {(search || statusFilter) && (
          <button
            type="button"
            style={btnSecondary}
            onClick={() => { setSearch(''); setSearchInput(''); setStatusFilter(''); setPage(1) }}
          >
            Clear
          </button>
        )}
      </form>

      <div style={cardStyle}>
        {isError ? (
          <ListError error={loadError} onRetry={() => void refetch()} />
        ) : isLoading ? (
          <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--color-text-secondary)' }}>Loading...</div>
        ) : products.length === 0 ? (
          <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--color-text-secondary)' }}>No products found.</div>
        ) : (
          <div className="admin-table-wrap">
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                {['', 'Name', 'Category', 'Base Price', 'Variants', 'Status', 'Created', 'Actions'].map(h => (
                  <th key={h} style={{ padding: '0.75rem 1rem', background: 'var(--color-surface-raised)', textAlign: 'left', fontSize: '0.8125rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap' }}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {products.map(product => {
                const thumbImg = product.images?.[0]
                return (
                  <tr key={product.id}>
                    <td style={{ padding: '0.75rem 1rem', borderBottom: '1px solid var(--color-border)', verticalAlign: 'middle' }}>
                      {thumbImg ? (
                        <img
                          src={thumbImg.url}
                          alt={product.name}
                          style={{ width: 40, height: 40, objectFit: 'cover', borderRadius: '4px', display: 'block' }}
                        />
                      ) : (
                        <div style={{ width: 40, height: 40, borderRadius: '4px', background: 'var(--color-border)' }} />
                      )}
                    </td>
                    <td style={{ padding: '0.75rem 1rem', borderBottom: '1px solid var(--color-border)', fontSize: '0.9375rem', verticalAlign: 'middle', fontWeight: 600, color: 'var(--color-text)', maxWidth: '220px' }}>
                      <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{product.name}</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)', fontWeight: 400 }}>{product.slug}</div>
                    </td>
                    <td style={{ padding: '0.75rem 1rem', borderBottom: '1px solid var(--color-border)', fontSize: '0.9375rem', verticalAlign: 'middle', color: 'var(--color-text-secondary)' }}>
                      {product.category?.name ?? '—'}
                    </td>
                    <td style={{ padding: '0.75rem 1rem', borderBottom: '1px solid var(--color-border)', fontSize: '0.9375rem', verticalAlign: 'middle', whiteSpace: 'nowrap' }}>
                      {'₹'} {parseFloat(product.basePrice).toLocaleString('en-IN')}
                    </td>
                    <td style={{ padding: '0.75rem 1rem', borderBottom: '1px solid var(--color-border)', fontSize: '0.9375rem', verticalAlign: 'middle', textAlign: 'center' }}>
                      {product.variantCount ?? product.variants?.length ?? 0}
                    </td>
                    <td style={{ padding: '0.75rem 1rem', borderBottom: '1px solid var(--color-border)', fontSize: '0.9375rem', verticalAlign: 'middle' }}>
                      <span style={statusBadge(product.status === 'published')}>{product.status}</span>
                    </td>
                    <td style={{ padding: '0.75rem 1rem', borderBottom: '1px solid var(--color-border)', fontSize: '0.8125rem', verticalAlign: 'middle', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap' }}>
                      {new Date(product.createdAt).toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' })}
                    </td>
                    <td style={{ padding: '0.75rem 1rem', borderBottom: '1px solid var(--color-border)', verticalAlign: 'middle' }}>
                      <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                        <Link
                          to={`/admin/products/${product.id}/edit`}
                          style={{ ...btnSecondary, padding: '0.375rem 0.75rem', fontSize: '0.8125rem', textDecoration: 'none', display: 'inline-block' }}
                        >
                          Edit
                        </Link>
                        <button
                          style={btnDanger}
                          onClick={() => handleDelete(product.id, product.name, product.status)}
                          disabled={deleteMutation.isPending}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          </div>
        )}

        {!isLoading && totalPages > 1 && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', justifyContent: 'center', padding: '1rem' }}>
            <button
              style={btnSecondary}
              disabled={page <= 1}
              onClick={() => setPage(p => p - 1)}
            >
              Prev
            </button>
            <span style={{ fontSize: '0.9375rem', color: 'var(--color-text-secondary)' }}>
              Page {page} of {totalPages}
            </span>
            <button
              style={btnSecondary}
              disabled={page >= totalPages}
              onClick={() => setPage(p => p + 1)}
            >
              Next
            </button>
          </div>
        )}
      </div>

      {!isLoading && total > 0 && (
        <div style={{ marginTop: '0.75rem', fontSize: '0.8125rem', color: 'var(--color-text-secondary)' }}>
          {total} product{total !== 1 ? 's' : ''} total
        </div>
      )}
    </div>
  )
}
