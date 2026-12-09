import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { adminService } from '@/services/admin.service'
import Pagination from '@/components/admin/Pagination'
import ListError from '@/components/admin/ListError'

const inputStyle: React.CSSProperties = { width: '100%', padding: '0.625rem 0.75rem', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)', fontSize: '0.9375rem', outline: 'none', fontFamily: 'var(--font-body)', boxSizing: 'border-box', background: 'white' }
const cardStyle: React.CSSProperties = { background: 'white', borderRadius: 'var(--radius-lg)', boxShadow: 'var(--shadow-sm)', overflow: 'hidden', marginBottom: '1.5rem' }
const thStyle: React.CSSProperties = { padding: '0.75rem 1rem', background: 'var(--color-surface-raised)', textAlign: 'left', fontSize: '0.8125rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap' }
const tdStyle: React.CSSProperties = { padding: '0.75rem 1rem', borderBottom: '1px solid var(--color-border)', fontSize: '0.9375rem', verticalAlign: 'middle' }

const ACTION_LABELS: Record<string, string> = {
  'category.create':       'Category Created',
  'category.update':       'Category Updated',
  'category.delete':       'Category Deleted',
  'product.create':        'Product Created',
  'product.update':        'Product Updated',
  'product.delete':        'Product Deleted',
  'voucher.create':        'Voucher Created',
  'voucher.update':        'Voucher Updated',
  'voucher.delete':        'Voucher Deleted',
  'banner.create':         'Banner Created',
  'banner.update':         'Banner Updated',
  'banner.delete':         'Banner Deleted',
  'shipping_zone.create':  'Shipping Zone Created',
  'shipping_zone.update':  'Shipping Zone Updated',
  'shipping_zone.delete':  'Shipping Zone Deleted',
  'order.status_updated':  'Order Status Updated',
  'staff.assigned':        'Staff Assigned',
  'staff.role_changed':    'Staff Role Changed',
  'staff.revoked':         'Staff Revoked',
  'staff_role.created':    'Role Created',
  'staff_role.updated':    'Role Updated',
  'staff_role.deleted':    'Role Deleted',
  'permission.created':    'Permission Created',
  'permission.updated':    'Permission Updated',
  'permission.deleted':    'Permission Deleted',
  // Retired keys, kept so entries written before the rename stay readable.
  // 'staff.role_updated' meant two different things — a user's role being
  // swapped and a role's permissions being edited — hence the split above.
  'staff.role_updated':    'Staff Role Changed',
  'staff.role_created':    'Role Created',
  'staff.role_deleted':    'Role Deleted',
}

const ACTION_COLORS: Record<string, { bg: string; color: string }> = {
  create: { bg: 'var(--color-success-bg)', color: 'var(--color-success)' },
  update: { bg: 'var(--color-marigold-bg)', color: 'var(--color-marigold-text)' },
  delete: { bg: 'var(--color-error-bg)', color: 'var(--color-error)' },
  status_updated: { bg: 'var(--color-indigo-bg)', color: 'var(--color-indigo)' },
}

function getActionStyle(action: string) {
  if (action.includes('delete')) return ACTION_COLORS.delete
  if (action.includes('create')) return ACTION_COLORS.create
  if (action.includes('update') || action.includes('status_updated')) return ACTION_COLORS.update
  return { bg: 'var(--color-surface-raised)', color: 'var(--color-text-secondary)' }
}

function formatMeta(metadata: Record<string, unknown> | null): string {
  if (!metadata) return ''
  const m = metadata as Record<string, string>

  if (m.from && m.to) {
    const label = m.orderNumber ? `${m.orderNumber}: ` : ''
    return `${label}${m.from} → ${m.to}`
  }
  if (m.name) return String(m.name)
  if (m.code) return String(m.code)
  if (m.title) return String(m.title)
  if (m.label) return String(m.label)

  const entries = Object.entries(m)
  if (entries.length === 0) return ''
  return entries.map(([k, v]) => `${k}: ${v}`).join(' · ')
}

const ENTITY_LABELS: Record<string, string> = {
  category:      'Category',
  product:       'Product',
  voucher:       'Voucher',
  banner:        'Banner',
  shipping_zone: 'Shipping Zone',
  order:         'Order',
  staff:         'Staff',
  staff_role:    'Role',
  permission:    'Permission',
}

const LIMIT = 10

export default function AdminAuditLogsPage() {
  const [page, setPage] = useState(1)
  const [entityTypeFilter, setEntityTypeFilter] = useState('')
  const [actionFilter, setActionFilter] = useState('')

  const { data, isLoading, isError, error: loadError, refetch } = useQuery({
    queryKey: ['admin', 'audit-logs', page, entityTypeFilter],
    queryFn: () => adminService.auditLogs.getAll(page, LIMIT, entityTypeFilter || undefined),
    staleTime: 0,
    refetchOnMount: 'always',
  })

  const allItems = data?.items ?? []
  const totalPages = data?.totalPages ?? 1
  const total = data?.total ?? 0

  const filtered = allItems.filter(l => {
    if (actionFilter && !ACTION_LABELS[l.action]?.toLowerCase().includes(actionFilter.toLowerCase()) && !l.action.toLowerCase().includes(actionFilter.toLowerCase())) return false
    return true
  })

  return (
    <div className="admin-page">
      <div className="admin-page-header">
        <h1 style={{ fontFamily: 'var(--font-heading)', fontSize: '1.75rem', fontWeight: 400, color: 'var(--color-text)', margin: 0 }}>Audit Logs</h1>
      </div>

      <div style={{ ...cardStyle, padding: '1rem 1.5rem', display: 'flex', gap: '1rem', alignItems: 'flex-end', flexWrap: 'wrap' }}>
        <div style={{ flex: '1 1 160px' }}>
          <label style={{ fontSize: '0.8125rem', fontWeight: 600, color: 'var(--color-text)', marginBottom: '0.375rem', display: 'block' }}>Entity Type</label>
          <select style={inputStyle} value={entityTypeFilter} onChange={e => { setEntityTypeFilter(e.target.value); setPage(1) }}>
            <option value="">All Types</option>
            {Object.entries(ENTITY_LABELS).map(([val, label]) => (
              <option key={val} value={val}>{label}</option>
            ))}
          </select>
        </div>
        <div style={{ flex: '2 1 200px' }}>
          <label style={{ fontSize: '0.8125rem', fontWeight: 600, color: 'var(--color-text)', marginBottom: '0.375rem', display: 'block' }}>Action</label>
          <input style={inputStyle} value={actionFilter} placeholder="e.g. Created, Deleted..." onChange={e => { setActionFilter(e.target.value); setPage(1) }} />
        </div>
      </div>

      <div style={cardStyle}>
        {isError ? (
          <ListError error={loadError} onRetry={() => void refetch()} />
        ) : isLoading ? (
          <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--color-text-secondary)' }}>Loading...</div>
        ) : filtered.length === 0 ? (
          <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--color-text-secondary)' }}>No audit logs found.</div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  <th style={thStyle}>Timestamp</th>
                  <th style={thStyle}>User</th>
                  <th style={thStyle}>Action</th>
                  <th style={thStyle}>Entity</th>
                  <th style={thStyle}>Details</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(log => {
                  const actionLabel = ACTION_LABELS[log.action] ?? log.action
                  const actionStyle = getActionStyle(log.action)
                  const entityLabel = ENTITY_LABELS[log.entityType] ?? log.entityType
                  const detail = formatMeta(log.metadata)
                  return (
                    <tr key={log.id}>
                      <td style={{ ...tdStyle, fontSize: '0.8125rem', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap' }}>
                        {new Date(log.createdAt).toLocaleString('en-IN')}
                      </td>
                      <td style={tdStyle}>
                        {log.actorName ? (
                          <>
                            <span style={{ fontWeight: 700 }}>{log.actorName}</span>
                            <small style={{ color: 'var(--color-text-secondary)', display: 'block' }}>{log.actorEmail}</small>
                          </>
                        ) : (
                          <span style={{ color: 'var(--color-text-secondary)', fontSize: '0.8125rem' }}>
                            {log.actorId ? log.actorId.slice(0, 8) + '...' : 'System'}
                          </span>
                        )}
                      </td>
                      <td style={tdStyle}>
                        <span style={{ display: 'inline-block', padding: '0.2rem 0.6rem', borderRadius: 'var(--radius-full)', fontSize: '0.8125rem', fontWeight: 600, background: actionStyle.bg, color: actionStyle.color, whiteSpace: 'nowrap' }}>
                          {actionLabel}
                        </span>
                      </td>
                      <td style={{ ...tdStyle, color: 'var(--color-text-secondary)' }}>{entityLabel}</td>
                      <td style={{ ...tdStyle, fontWeight: 500 }}>
                        {detail || <span style={{ color: 'var(--color-text-secondary)', fontSize: '0.8125rem' }}>—</span>}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
        <Pagination page={page} totalPages={totalPages} total={total} limit={LIMIT} onPageChange={setPage} />
      </div>
    </div>
  )
}
