import { useState, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { adminService } from '@/services/admin.service'
import type { Category } from '@/services/admin.service'
import ImageUploadInput from '@/components/admin/ImageUploadInput'
import Pagination from '@/components/admin/Pagination'
import ConfirmModal from '@/components/admin/ConfirmModal'
import { getErrorMessage } from '@/lib/error'
import { btnType, labelType } from '@/lib/ui'
import { usePageClamp } from '@/lib/usePageClamp'
import ListError from '@/components/admin/ListError'
import { capInput } from '@/lib/capitalize'

const inputStyle: React.CSSProperties = { width: '100%', padding: '0.625rem 0.75rem', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)', fontSize: '0.9375rem', outline: 'none', fontFamily: 'var(--font-body)', boxSizing: 'border-box', background: 'white' }
const labelStyle: React.CSSProperties = { fontSize: '0.8125rem', fontWeight: 600, color: 'var(--color-text)', marginBottom: '0.375rem', display: 'block', ...labelType }
const cardStyle: React.CSSProperties = { background: 'white', borderRadius: 'var(--radius-lg)', boxShadow: 'var(--shadow-sm)', overflow: 'hidden', marginBottom: '1.5rem' }
const btnPrimary: React.CSSProperties = { background: 'var(--color-primary)', color: 'white', padding: '0.625rem 1.25rem', borderRadius: 'var(--radius-md)', fontWeight: 600, border: 'none', cursor: 'pointer', fontSize: '0.9375rem', fontFamily: 'var(--font-body)', ...btnType }
const btnSecondary: React.CSSProperties = { background: 'transparent', color: 'var(--color-text)', padding: '0.625rem 1.25rem', borderRadius: 'var(--radius-md)', fontWeight: 600, border: '1px solid var(--color-border)', cursor: 'pointer', fontSize: '0.9375rem', fontFamily: 'var(--font-body)', ...btnType }
const btnDanger: React.CSSProperties = { background: 'var(--color-error)', color: 'white', padding: '0.375rem 0.75rem', borderRadius: 'var(--radius-md)', fontWeight: 600, border: 'none', cursor: 'pointer', fontSize: '0.8125rem', fontFamily: 'var(--font-body)', ...btnType }
const thStyle: React.CSSProperties = { padding: '0.75rem 1rem', background: 'var(--color-surface-raised)', textAlign: 'left', fontSize: '0.8125rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap' }
const hintStyle: React.CSSProperties = { fontSize: '0.75rem', color: 'var(--color-text-muted)', margin: '0.25rem 0 0' }
const tdStyle: React.CSSProperties = { padding: '0.75rem 1rem', borderBottom: '1px solid var(--color-border)', fontSize: '0.9375rem', verticalAlign: 'middle' }

const overlayStyle: React.CSSProperties = { position: 'fixed', inset: 0, background: 'rgb(26 23 20 / 0.45)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }
const modalStyle: React.CSSProperties = { background: 'white', borderRadius: 'var(--radius-lg)', boxShadow: 'var(--shadow-xl)', width: '100%', maxWidth: '560px', maxHeight: '90vh', overflowY: 'auto', display: 'flex', flexDirection: 'column' }
const modalHeaderStyle: React.CSSProperties = { padding: '1.25rem 1.5rem', borderBottom: '1px solid var(--color-border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', position: 'sticky', top: 0, background: 'white', zIndex: 1 }

function ActiveBadge({ active }: { active: boolean }) {
  return <span style={{ display: 'inline-block', padding: '0.2rem 0.5rem', borderRadius: 'var(--radius-full)', fontSize: '0.6875rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', background: active ? 'var(--color-success-bg)' : 'var(--color-surface-raised)', color: active ? 'var(--color-success)' : 'var(--color-text-muted)' }}>{active ? 'Active' : 'Inactive'}</span>
}

const LIMIT = 10

export default function AdminCategoriesPage() {
  const qc = useQueryClient()
  const [page, setPage] = useState(1)
  const [confirmId, setConfirmId] = useState<string | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [imageUrl, setImageUrl] = useState('')
  const [isActive, setIsActive] = useState(true)
  const [parentId, setParentId] = useState('')
  const [sortOrder, setSortOrder] = useState('0')
  const [nameErr, setNameErr] = useState('')
  const [formError, setFormError] = useState('')

  const { data, isLoading, isError, error: loadError, refetch } = useQuery({
    queryKey: ['admin', 'categories', page],
    queryFn: () => adminService.categories.getAll(page, LIMIT),
  })

  const categories = data?.items ?? []
  const totalPages = data?.totalPages ?? 1
  const total = data?.total ?? 0
  // The pager is hidden while the list is empty, so the clamp is called here.
  usePageClamp(page, totalPages, total, setPage)

  // Every category, for the parent picker and the Parent column — the table
  // itself is paged, so its own rows are not enough to name a parent.
  const { data: allData } = useQuery({
    queryKey: ['admin', 'categories', 'all'],
    queryFn: () => adminService.categories.listAll(),
  })
  const all = allData?.items ?? []
  const nameOf = (id: string | null) => (id ? all.find(c => c.id === id)?.name ?? '—' : '')
  // A category cannot sit under itself or anything filed beneath it.
  const descendants = (id: string) => {
    const out = new Set([id])
    for (let grew = true; grew;) {
      grew = false
      for (const c of all) if (c.parentId && out.has(c.parentId) && !out.has(c.id)) { out.add(c.id); grew = true }
    }
    return out
  }
  const blocked = editingId ? descendants(editingId) : new Set<string>()
  const parentOptions = all.filter(c => !blocked.has(c.id))

  const onSuccess = () => {
    qc.invalidateQueries({ queryKey: ['admin', 'categories'] })
    setShowForm(false)
    setEditingId(null)
    setName('')
    setDescription('')
    setImageUrl('')
    setIsActive(true)
    setParentId('')
    setSortOrder('0')
    setNameErr('')
    setFormError('')
  }

  const onError = (err: unknown) => setFormError(getErrorMessage(err))

  const createMut = useMutation({
    mutationFn: () => adminService.categories.create({
      name: name.trim(),
      description: description.trim() || undefined,
      imageUrl: imageUrl || undefined,
      parentId: parentId || undefined,
      sortOrder: Number(sortOrder) || 0,
      isActive,
    }),
    onSuccess,
    onError,
  })

  const updateMut = useMutation({
    mutationFn: () => adminService.categories.update(editingId!, {
      name: name.trim(),
      description,
      imageUrl,
      // null, not undefined: an omitted field is "unchanged", so moving a
      // sub-category back to the top level has to say so explicitly.
      parentId: parentId || null,
      sortOrder: Number(sortOrder) || 0,
      isActive,
    }),
    onSuccess,
    onError,
  })

  const removeMut = useMutation({
    mutationFn: (id: string) => adminService.categories.remove(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin', 'categories'] }); setConfirmId(null) },
  })

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim()) { setNameErr('This field is required.'); return }
    if (name.trim().length < 2) { setNameErr('Name must be at least 2 characters.'); return }
    const order = Number(sortOrder || 0)
    if (!Number.isInteger(order) || order < 0) { setFormError('Display order must be a whole number, 0 or more.'); return }
    setNameErr('')
    if (editingId) updateMut.mutate()
    else createMut.mutate()
  }

  function handleEdit(cat: Category) {
    setEditingId(cat.id)
    setName(cat.name)
    setDescription(cat.description ?? '')
    setImageUrl(cat.imageUrl ?? '')
    setIsActive(cat.isActive)
    setParentId(cat.parentId ?? '')
    setSortOrder(String(cat.sortOrder ?? 0))
    setFormError('')
    setShowForm(true)
  }

  function handleCancel() {
    setShowForm(false)
    setEditingId(null)
    setName('')
    setDescription('')
    setImageUrl('')
    setIsActive(true)
    setParentId('')
    setSortOrder('0')
    setNameErr('')
    setFormError('')
  }

  function handleDelete(id: string) {
    setConfirmId(id)
  }

  const isPending = createMut.isPending || updateMut.isPending

  useEffect(() => {
    if (!showForm) return
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') handleCancel() }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [showForm])

  return (
    <div className="admin-page">
      <div className="admin-page-header">
        <h1 style={{ fontFamily: 'var(--font-heading)', fontSize: '1.75rem', fontWeight: 400, color: 'var(--color-text)', margin: 0 }}>Categories</h1>
        <button style={btnPrimary} onClick={() => { handleCancel(); setShowForm(true) }}>Add New</button>
      </div>

      <ConfirmModal
        isOpen={!!confirmId}
        title="Delete Category"
        message="Are you sure you want to delete this category? This action cannot be undone."
        isPending={removeMut.isPending}
        error={removeMut.isError ? getErrorMessage(removeMut.error) : undefined}
        onConfirm={() => removeMut.mutate(confirmId!)}
        onCancel={() => { setConfirmId(null); removeMut.reset() }}/>

      {showForm && (
        <div style={overlayStyle} onClick={handleCancel}>
          <div style={modalStyle} onClick={e => e.stopPropagation()}>
            <div style={modalHeaderStyle}>
              <span style={{ fontWeight: 700, fontSize: '1rem', color: 'var(--color-text)' }}>{editingId ? 'Edit Category' : 'New Category'}</span>
              <button type="button" onClick={handleCancel} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '1.5rem', lineHeight: 1, color: 'var(--color-text-secondary)', padding: '0.25rem 0.5rem' }}>×</button>
            </div>
            <form onSubmit={handleSubmit} noValidate style={{ padding: '1.5rem' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                <div className="admin-form-grid">
                  <div>
                    <label style={labelStyle}>Name<span style={{ color: 'var(--color-error)', marginLeft: '0.2rem' }}>*</span></label>
                    <input style={inputStyle} value={name} maxLength={100} onChange={e => { setName(capInput(e, 'words')); setNameErr('') }} placeholder="e.g. Kurta" />
                    {nameErr && <p style={{ color: 'var(--color-error)', fontSize: '0.75rem', marginTop: '0.25rem', marginBottom: 0 }}>{nameErr}</p>}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', paddingTop: '1.5rem' }}>
                    <input type="checkbox" id="cat-active" checked={isActive} onChange={e => setIsActive(e.target.checked)} style={{ width: 16, height: 16, cursor: 'pointer' }} />
                    <label htmlFor="cat-active" style={{ ...labelStyle, margin: 0, cursor: 'pointer' }}>Is Active</label>
                  </div>
                </div>
                <div className="admin-form-grid">
                  <div>
                    <label style={labelStyle} htmlFor="cat-parent">Parent category</label>
                    <select id="cat-parent" className="select" style={inputStyle} value={parentId} onChange={e => setParentId(e.target.value)}>
                      <option value="">None — a top-level category</option>
                      {parentOptions.map(c => <option key={c.id} value={c.id}>{c.parentId ? `${nameOf(c.parentId)} › ${c.name}` : c.name}</option>)}
                    </select>
                    <p style={hintStyle}>
                      Top-level categories appear in the storefront menu; a sub-category's pieces also show on its parent's page.
                    </p>
                  </div>
                  <div>
                    <label style={labelStyle} htmlFor="cat-order">Display order</label>
                    <input id="cat-order" style={inputStyle} type="number" min={0} step={1} value={sortOrder} onChange={e => setSortOrder(e.target.value)} />
                    <p style={hintStyle}>
                      Lower comes first in the storefront menu and the Shop-by-garment tiles.
                    </p>
                  </div>
                </div>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '0.375rem' }}>
                    <label style={{ ...labelStyle, marginBottom: 0 }}>Description</label>
                    <span style={{ fontSize: '0.75rem', color: description.length > 450 ? 'var(--color-error)' : 'var(--color-text-muted)' }}>{description.length}/500</span>
                  </div>
                  <textarea style={{ ...inputStyle, minHeight: '100px', resize: 'vertical' }} value={description} maxLength={500} onChange={e => setDescription(capInput(e, 'first'))} />
                </div>
                <div>
                  <ImageUploadInput value={imageUrl} onChange={setImageUrl} label="Category Image" aspectRatio="4/5" />
                  <p style={hintStyle}>
                    Used for the storefront tile and menu. A portrait image (4:5) crops best; leave blank to keep the designed art.
                  </p>
                </div>
              </div>
              {formError && (
                <p style={{ color: 'var(--color-error)', fontSize: '0.875rem', marginTop: '1rem', marginBottom: 0, padding: '0.625rem 0.75rem', background: 'var(--color-error-bg)', borderRadius: 'var(--radius-md)' }}>
                  {formError}
                </p>
              )}
              <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1.25rem' }}>
                <button type="submit" style={btnPrimary} disabled={isPending}>{isPending ? 'Saving...' : 'Save'}</button>
                <button type="button" style={btnSecondary} onClick={handleCancel}>Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}

      <div style={cardStyle}>
        {isError ? (
          <ListError error={loadError} onRetry={() => void refetch()} />
        ) : isLoading ? (
          <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--color-text-secondary)' }}>Loading...</div>
        ) : categories.length === 0 ? (
          <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--color-text-secondary)' }}>No categories found.</div>
        ) : (
          <>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr>
                    <th style={thStyle}>Image</th>
                    <th style={thStyle}>Name</th>
                    <th style={thStyle}>Slug</th>
                    <th style={thStyle}>Parent</th>
                    <th style={thStyle}>Order</th>
                    <th style={thStyle}>Status</th>
                    <th style={thStyle}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {categories.map(cat => (
                    <tr key={cat.id}>
                      <td style={tdStyle}>
                        {cat.imageUrl && (
                          <img src={cat.imageUrl} alt={cat.name} style={{ width: 40, height: 40, objectFit: 'cover', borderRadius: 4, display: 'block' }}
                            onError={e => { (e.currentTarget as HTMLImageElement).style.display = 'none' }} />
                        )}
                      </td>
                      <td style={{ ...tdStyle, fontWeight: 600 }}>{cat.name}</td>
                      <td style={{ ...tdStyle, color: 'var(--color-text-secondary)', fontSize: '0.875rem' }}>{cat.slug}</td>
                      <td style={{ ...tdStyle, color: 'var(--color-text-secondary)', fontSize: '0.875rem' }}>{nameOf(cat.parentId) || '—'}</td>
                      <td style={{ ...tdStyle, color: 'var(--color-text-secondary)', fontSize: '0.875rem' }}>{cat.sortOrder ?? 0}</td>
                      <td style={tdStyle}><ActiveBadge active={cat.isActive} /></td>
                      <td style={tdStyle}>
                        <div style={{ display: 'flex', gap: '0.5rem' }}>
                          <button style={{ ...btnSecondary, padding: '0.375rem 0.75rem', fontSize: '0.8125rem' }} onClick={() => handleEdit(cat)}>Edit</button>
                          <button style={btnDanger} onClick={() => handleDelete(cat.id)}>Delete</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={page} totalPages={totalPages} total={total} limit={LIMIT} onPageChange={setPage} />
          </>
        )}
      </div>
    </div>
  )
}
