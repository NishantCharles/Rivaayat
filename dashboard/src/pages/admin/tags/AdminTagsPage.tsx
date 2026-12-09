import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { adminService } from '@/services/admin.service'
import type { Tag } from '@/services/admin.service'
import Pagination from '@/components/admin/Pagination'
import ConfirmModal from '@/components/admin/ConfirmModal'
import { getErrorMessage } from '@/lib/error'
import { btnType, labelType } from '@/lib/ui'
import ListError from '@/components/admin/ListError'
import { capInput } from '@/lib/capitalize'

const cardStyle: React.CSSProperties = { background: 'white', borderRadius: 'var(--radius-lg)', boxShadow: 'var(--shadow-sm)', overflow: 'hidden', marginBottom: '1.5rem' }
const inputStyle: React.CSSProperties = { width: '100%', padding: '0.625rem 0.75rem', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)', fontSize: '0.9375rem', outline: 'none', fontFamily: 'var(--font-body)', boxSizing: 'border-box', background: 'white', minHeight: '2.75rem' }
const labelStyle: React.CSSProperties = { fontSize: '0.8125rem', fontWeight: 600, color: 'var(--color-text)', marginBottom: '0.375rem', display: 'block', ...labelType }
const btnPrimary: React.CSSProperties = { background: 'var(--color-primary)', color: 'white', padding: '0.625rem 1.25rem', borderRadius: 'var(--radius-md)', fontWeight: 600, border: 'none', cursor: 'pointer', fontSize: '0.9375rem', fontFamily: 'var(--font-body)', minHeight: '2.75rem', ...btnType }
const btnSmall: React.CSSProperties = { background: 'transparent', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)', padding: '0.5rem 0.75rem', fontSize: '0.8125rem', cursor: 'pointer', fontFamily: 'var(--font-body)', color: 'var(--color-text)', minHeight: '2.75rem', ...btnType }
const btnDanger: React.CSSProperties = { ...btnSmall, color: 'var(--color-error)', borderColor: 'var(--color-error-border)', ...btnType }
const thStyle: React.CSSProperties = { padding: '0.75rem 1rem', background: 'var(--color-surface-raised)', textAlign: 'left', fontSize: '0.8125rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap' }
const tdStyle: React.CSSProperties = { padding: '0.75rem 1rem', borderBottom: '1px solid var(--color-border)', fontSize: '0.9375rem', verticalAlign: 'middle' }
const overlayStyle: React.CSSProperties = { position: 'fixed', inset: 0, background: 'rgb(26 23 20 / 0.45)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }
const modalStyle: React.CSSProperties = { background: 'white', borderRadius: 'var(--radius-lg)', boxShadow: 'var(--shadow-xl)', width: '100%', maxWidth: '460px', maxHeight: '92vh', overflowY: 'auto' }

const LIMIT = 15
const TYPES = ['colour', 'occasion', 'fabric', 'style', 'other'] as const

/**
 * Product tags — colour, occasion, fabric and so on.
 *
 * `GET /tags` returns every tag because the product form needs the full list to
 * build its picker, so this page pages in the browser rather than making the
 * endpoint paginated and breaking that.
 */
export default function AdminTagsPage() {
  const qc = useQueryClient()
  const [page, setPage] = useState(1)
  const [typeFilter, setTypeFilter] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [type, setType] = useState<string>('other')
  const [formError, setFormError] = useState('')
  const [nameErr, setNameErr] = useState('')
  const [confirmId, setConfirmId] = useState<string | null>(null)

  const { data: tags = [], isLoading, isError, error: loadError, refetch } = useQuery({
    queryKey: ['admin', 'tags'],
    queryFn: () => adminService.tags.getAll(),
  })

  const filtered = typeFilter ? tags.filter((t) => t.type === typeFilter) : tags
  const totalPages = Math.max(1, Math.ceil(filtered.length / LIMIT))
  const safePage = Math.min(page, totalPages)
  const visible = filtered.slice((safePage - 1) * LIMIT, safePage * LIMIT)

  function openCreate() {
    setEditingId(null); setName(''); setType('other')
    setFormError(''); setNameErr(''); setShowForm(true)
  }

  function openEdit(t: Tag) {
    setEditingId(t.id); setName(t.name); setType(t.type)
    setFormError(''); setNameErr(''); setShowForm(true)
  }

  const saveMut = useMutation({
    mutationFn: () => {
      const payload = { name: name.trim(), type }
      return editingId ? adminService.tags.update(editingId, payload) : adminService.tags.create(payload)
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin', 'tags'] }); setShowForm(false) },
    onError: (e: unknown) => setFormError(getErrorMessage(e)),
  })

  const deleteMut = useMutation({
    mutationFn: (id: string) => adminService.tags.remove(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin', 'tags'] }); setConfirmId(null) },
  })

  function submit(e: React.FormEvent) {
    e.preventDefault()
    setFormError('')
    if (!name.trim()) { setNameErr('Name is required'); return }
    setNameErr('')
    saveMut.mutate()
  }

  const target = tags.find((t) => t.id === confirmId)

  return (
    <div className="admin-page">
      <div className="admin-page-header">
        <div>
          <h1 style={{ fontFamily: 'var(--font-heading)', fontSize: '1.75rem', fontWeight: 400, color: 'var(--color-text)', margin: 0 }}>Tags</h1>
          <p style={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)', margin: '0.25rem 0 0' }}>
            {tags.length} tag{tags.length === 1 ? '' : 's'} available when tagging a product.
          </p>
        </div>
        <button style={btnPrimary} onClick={openCreate}>+ New Tag</button>
      </div>

      <div style={{ marginBottom: '1.25rem', maxWidth: '16rem' }}>
        <label style={labelStyle}>Type</label>
        <select style={inputStyle} value={typeFilter} onChange={(e) => { setTypeFilter(e.target.value); setPage(1) }}>
          <option value="">All types</option>
          {TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
      </div>

      <div style={cardStyle}>
        {isError ? (
          <ListError error={loadError} onRetry={() => void refetch()} />
        ) : isLoading ? (
          <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--color-text-secondary)' }}>Loading tags...</div>
        ) : visible.length === 0 ? (
          <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--color-text-secondary)' }}>
            {typeFilter ? 'No tags of that type.' : 'No tags yet.'}
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  <th style={thStyle}>Name</th>
                  <th style={thStyle}>Type</th>
                  <th style={thStyle}></th>
                </tr>
              </thead>
              <tbody>
                {visible.map((t) => (
                  <tr key={t.id}>
                    <td style={{ ...tdStyle, fontWeight: 600 }}>{t.name}</td>
                    <td style={tdStyle}>
                      <span style={{ fontSize: '0.75rem', fontWeight: 600, padding: '0.125rem 0.5rem', borderRadius: '999px', background: 'var(--color-surface-raised)', color: 'var(--color-text-secondary)' }}>
                        {t.type}
                      </span>
                    </td>
                    <td style={tdStyle}>
                      <div style={{ display: 'flex', gap: '0.5rem' }}>
                        <button style={btnSmall} onClick={() => openEdit(t)}>Edit</button>
                        <button style={btnDanger} onClick={() => setConfirmId(t.id)}>Delete</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Pagination page={safePage} totalPages={totalPages} total={filtered.length} limit={LIMIT} onPageChange={setPage} />

      {showForm && (
        <div style={overlayStyle} onClick={() => setShowForm(false)}>
          <div style={modalStyle} onClick={(e) => e.stopPropagation()}>
            <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid var(--color-border)' }}>
              <h3 style={{ fontFamily: 'var(--font-heading)', fontSize: '1.25rem', fontWeight: 400, margin: 0 }}>
                {editingId ? 'Edit Tag' : 'New Tag'}
              </h3>
            </div>
            <form onSubmit={submit} style={{ padding: '1.5rem' }}>
              {formError && (
                <div style={{ marginBottom: '1rem', padding: '0.75rem', borderRadius: 'var(--radius-md)', background: 'var(--color-error-bg)', color: 'var(--color-error)', fontSize: '0.875rem' }}>{formError}</div>
              )}
              <div style={{ marginBottom: '1.25rem' }}>
                <label style={labelStyle}>Name *</label>
                <input
                  style={{ ...inputStyle, borderColor: nameErr ? 'var(--color-error)' : 'var(--color-border)' }}
                  value={name}
                  onChange={(e) => { setName(capInput(e, 'words')); setNameErr('') }}
                  placeholder="e.g. Emerald"
                  autoFocus
                />
                {nameErr && <div style={{ color: 'var(--color-error)', fontSize: '0.8125rem', marginTop: '0.25rem' }}>{nameErr}</div>}
              </div>
              <div style={{ marginBottom: '1.5rem' }}>
                <label style={labelStyle}>Type</label>
                <select style={inputStyle} value={type} onChange={(e) => setType(e.target.value)}>
                  {TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
              <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
                <button type="button" style={btnSmall} onClick={() => setShowForm(false)}>Cancel</button>
                <button type="submit" style={{ ...btnPrimary, opacity: saveMut.isPending ? 0.6 : 1 }} disabled={saveMut.isPending}>
                  {saveMut.isPending ? 'Saving...' : editingId ? 'Save Changes' : 'Create Tag'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={confirmId !== null}
        title="Delete tag?"
        message={target ? `"${target.name}" will be removed from every product that carries it.` : 'This tag will be removed.'}
        confirmLabel="Delete"
        onCancel={() => { setConfirmId(null); deleteMut.reset() }}
        onConfirm={() => confirmId && deleteMut.mutate(confirmId)}
        isPending={deleteMut.isPending}
        error={deleteMut.isError ? getErrorMessage(deleteMut.error) : undefined}
      />
    </div>
  )
}
