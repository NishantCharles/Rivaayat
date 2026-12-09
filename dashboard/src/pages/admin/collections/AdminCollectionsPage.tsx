import { useState, useEffect, useRef } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { adminCollectionService } from '@/services/collection.service'
import type { Collection, CollectionProduct } from '@/services/collection.service'
import { adminService } from '@/services/admin.service'
import type { Product } from '@/types/api.types'
import { getErrorMessage } from '@/lib/error'
import ImageUploadInput from '@/components/admin/ImageUploadInput'
import ConfirmModal from '@/components/admin/ConfirmModal'
import Pagination from '@/components/admin/Pagination'
import { btnType, labelType } from '@/lib/ui'
import ListError from '@/components/admin/ListError'
import { capInput } from '@/lib/capitalize'

const cardStyle: React.CSSProperties = { background: 'white', borderRadius: 'var(--radius-lg)', boxShadow: 'var(--shadow-sm)', overflow: 'hidden', marginBottom: '1.5rem' }
const btnPrimary: React.CSSProperties = { background: 'var(--color-primary)', color: 'white', padding: '0.625rem 1.25rem', borderRadius: 'var(--radius-md)', fontWeight: 600, border: 'none', cursor: 'pointer', fontSize: '0.9375rem', fontFamily: 'var(--font-body)', minHeight: '2.75rem', ...btnType }
const btnSecondary: React.CSSProperties = { background: 'transparent', border: '1px solid var(--color-border)', color: 'var(--color-text)', padding: '0.5rem 0.9rem', borderRadius: 'var(--radius-md)', fontSize: '0.875rem', fontWeight: 600, cursor: 'pointer', fontFamily: 'var(--font-body)', minHeight: '2.75rem', ...btnType }
const inputStyle: React.CSSProperties = { width: '100%', padding: '0.625rem 0.75rem', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)', fontSize: '0.9375rem', fontFamily: 'var(--font-body)', color: 'var(--color-text)', background: 'white', minHeight: '2.75rem' }
const labelStyle: React.CSSProperties = { display: 'block', fontSize: '0.8125rem', fontWeight: 600, marginBottom: '0.25rem', ...labelType }
const thStyle: React.CSSProperties = { textAlign: 'left', padding: '0.75rem 1rem', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--color-text-secondary)', borderBottom: '1px solid var(--color-border)', fontWeight: 600 }
const tdStyle: React.CSSProperties = { padding: '0.75rem 1rem', borderBottom: '1px solid var(--color-border)', verticalAlign: 'middle' }

/* The API returns every collection (there are only ever a handful), so the
   list is paged here, like Tags and Size Charts. */
const LIMIT = 10
/* Picker results per search — enough to scan, small enough to stay quick. */
const PICKER_LIMIT = 10

const STATUS_COLORS: Record<string, { bg: string; color: string }> = {
  Live: { bg: 'var(--color-success-bg)', color: 'var(--color-success)' },
  Scheduled: { bg: 'var(--color-info-bg)', color: 'var(--color-info)' },
  Expired: { bg: 'var(--color-warning-bg)', color: 'var(--color-warning)' },
  Off: { bg: 'var(--color-surface-raised)', color: 'var(--color-text-secondary)' },
}

/**
 * Curated collections (FR-2.1).
 *
 * A collection is not a category and not a tag: it spans categories, carries its
 * own page and image, and — the part that matters — has a **hand-picked order**.
 * That ordering is why this screen has move-up/move-down controls rather than
 * just a multi-select.
 *
 * ⚠️ The product list is saved with `PUT`, which **replaces** the membership.
 * The screen therefore holds the whole list and saves it in one go; there is no
 * "add one" call to fall back on.
 */
export default function AdminCollectionsPage() {
  const qc = useQueryClient()
  const [editingId, setEditingId] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [page, setPage] = useState(1)

  const { data: collections = [], isLoading, isError, error: loadError, refetch } = useQuery({
    queryKey: ['admin', 'collections'],
    queryFn: () => adminCollectionService.getAll(),
  })
  const totalPages = Math.max(1, Math.ceil(collections.length / LIMIT))
  // A delete can empty the last page; show the nearest page that still exists.
  const currentPage = Math.min(page, totalPages)
  const visible = collections.slice((currentPage - 1) * LIMIT, currentPage * LIMIT)

  const deleteMut = useMutation({
    mutationFn: (id: string) => adminCollectionService.remove(id),
    onSuccess: () => {
      setConfirmDeleteId(null)
      qc.invalidateQueries({ queryKey: ['admin', 'collections'] })
    },
    onError: (e: unknown) => setError(getErrorMessage(e)),
  })

  if (editingId || creating) {
    return (
      <CollectionEditor
        id={editingId}
        onClose={() => { setEditingId(null); setCreating(false) }}
      />
    )
  }

  return (
    <div className="admin-page">
      <ConfirmModal
        isOpen={!!confirmDeleteId}
        title="Delete collection"
        message="The collection and its product list go. The products themselves are untouched."
        onConfirm={() => deleteMut.mutate(confirmDeleteId!)}
        onCancel={() => setConfirmDeleteId(null)}
      />

      <div className="admin-page-header">
        <div>
          <h1 style={{ fontFamily: 'var(--font-heading)', fontSize: '1.75rem', fontWeight: 400, color: 'var(--color-text)', margin: 0 }}>Collections</h1>
          <p style={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)', margin: '0.25rem 0 0', maxWidth: '64ch' }}>
            Curated groups that cut across categories — an "Eid Edit" can hold a sherwani, a kurta and a
            waistcoat. Each gets its own page, and you choose the order they appear in.
          </p>
        </div>
        <button style={btnPrimary} onClick={() => setCreating(true)}>New Collection</button>
      </div>

      {error && (
        <div style={{ marginBottom: '1rem', padding: '0.75rem 1rem', borderRadius: 'var(--radius-md)', background: 'var(--color-error-bg)', color: 'var(--color-error)', fontSize: '0.875rem' }}>
          {error}
        </div>
      )}

      <div style={cardStyle}>
        <div className="admin-table-wrap">
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                {['Collection', 'Status', 'Products', 'Live between', ''].map((h) => (
                  <th key={h} style={thStyle}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {isError ? (
          <tr><td colSpan={99}><ListError error={loadError} onRetry={() => void refetch()} /></td></tr>
        ) : isLoading ? (
                <tr><td colSpan={5} style={{ padding: '2rem', textAlign: 'center', color: 'var(--color-text-secondary)' }}>Loading...</td></tr>
              ) : collections.length === 0 ? (
                <tr><td colSpan={5} style={{ padding: '3rem', textAlign: 'center', color: 'var(--color-text-secondary)' }}>
                  No collections yet. A banner that says "Wedding Collection" can point at one of these instead of a category.
                </td></tr>
              ) : (
                visible.map((c: Collection) => {
                  const sc = STATUS_COLORS[c.status] ?? STATUS_COLORS.Off
                  return (
                    <tr key={c.id}>
                      <td style={tdStyle}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                          {c.imageUrl && (
                            <img src={c.imageUrl} alt="" style={{ width: 44, height: 44, objectFit: 'cover', borderRadius: 'var(--radius-md)', border: '1px solid var(--color-border)' }} />
                          )}
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontWeight: 600 }}>{c.name}</div>
                            {/* The slug is the public URL, so it is worth showing. */}
                            <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>/collection/{c.slug}</div>
                          </div>
                        </div>
                      </td>
                      <td style={tdStyle}>
                        <span style={{ fontSize: '0.75rem', fontWeight: 600, padding: '0.125rem 0.5rem', borderRadius: '999px', background: sc.bg, color: sc.color }}>
                          {c.status}
                        </span>
                      </td>
                      <td style={{ ...tdStyle, textAlign: 'center' }}>{c.productCount}</td>
                      <td style={{ ...tdStyle, fontSize: '0.8125rem', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap' }}>
                        {c.validFrom || c.validTo
                          ? `${c.validFrom ? new Date(c.validFrom).toLocaleDateString('en-IN') : 'always'} → ${c.validTo ? new Date(c.validTo).toLocaleDateString('en-IN') : 'always'}`
                          : 'Always'}
                      </td>
                      <td style={tdStyle}>
                        <div style={{ display: 'flex', gap: '0.5rem' }}>
                          <button style={btnSecondary} onClick={() => setEditingId(c.id)}>Edit</button>
                          <button style={{ ...btnSecondary, color: 'var(--color-error)' }} onClick={() => setConfirmDeleteId(c.id)}>Delete</button>
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Pagination page={currentPage} totalPages={totalPages} total={collections.length} limit={LIMIT} onPageChange={setPage} />
    </div>
  )
}

/** `datetime-local` wants local time; slicing the ISO string shows UTC and shifts an Indian admin by 5.5 hours. */
function toLocalInput(value: string | null): string {
  if (!value) return ''
  const d = new Date(value)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function CollectionEditor({ id, onClose }: { id: string | null; onClose: () => void }) {
  const qc = useQueryClient()
  const createdId = useRef<string | null>(null)
  const isEdit = !!id

  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [imageUrl, setImageUrl] = useState('')
  const [isActive, setIsActive] = useState(true)
  const [sortOrder, setSortOrder] = useState('0')
  const [validFrom, setValidFrom] = useState('')
  const [validTo, setValidTo] = useState('')
  const [chosen, setChosen] = useState<CollectionProduct[]>([])
  const [error, setError] = useState('')

  const { data: collection } = useQuery({
    queryKey: ['admin', 'collection', id],
    queryFn: () => adminCollectionService.getOne(id!),
    enabled: isEdit,
  })

  /* The picker searches the whole catalogue on the server. It used to load the
     first 100 products into a <select>, so once the shop had more than that,
     the rest could never be added to a collection. Blank search = newest. */
  const [search, setSearch] = useState('')
  const [debounced, setDebounced] = useState('')
  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 250)
    return () => clearTimeout(t)
  }, [search])
  const { data: found, isFetching: searching } = useQuery({
    queryKey: ['admin', 'collection-picker-products', debounced],
    queryFn: () => adminService.products.getAll({ limit: PICKER_LIMIT, ...(debounced ? { search: debounced } : {}) }),
    placeholderData: (prev) => prev,
  })

  useEffect(() => {
    if (!collection) return
    setName(collection.name)
    setDescription(collection.description ?? '')
    setImageUrl(collection.imageUrl ?? '')
    setIsActive(collection.isActive)
    setSortOrder(String(collection.sortOrder ?? 0))
    setValidFrom(toLocalInput(collection.validFrom))
    setValidTo(toLocalInput(collection.validTo))
    setChosen(collection.products ?? [])
  }, [collection])

  const saveMut = useMutation({
    mutationFn: async () => {
      const payload = {
        name: name.trim(),
        description: description.trim(),
        imageUrl: imageUrl.trim() || null,
        isActive,
        sortOrder: Number(sortOrder) || 0,
        // ⚠️ Always sent, null included. Omitting a field reads as "unchanged",
        // so clearing a date would silently leave the old bound in place.
        validFrom: validFrom ? new Date(validFrom).toISOString() : null,
        validTo: validTo ? new Date(validTo).toISOString() : null,
      }
      // ⚠️ After the first create the editor stays open in "new" mode, so a
      // second Save (or a retry after the product list failed to save) created
      // a duplicate collection. The id it was given is kept and used from then on.
      const targetId = id ?? createdId.current
      const savedCollection = targetId
        ? await adminCollectionService.update(targetId, payload)
        : await adminCollectionService.create(payload)
      createdId.current = savedCollection.id
      await adminCollectionService.setProducts(savedCollection.id, chosen.map((p) => p.id))
      return savedCollection
    },
    onSuccess: () => {
      setError('')
      qc.invalidateQueries({ queryKey: ['admin', 'collections'] })
      qc.invalidateQueries({ queryKey: ['admin', 'collection', id] })
      // Back to the list after a create or an edit; staying on the form (still
      // titled "New Collection" after a create) read as "nothing was saved".
      onClose()
    },
    onError: (e: unknown) => setError(getErrorMessage(e)),
  })

  const chosenIds = new Set(chosen.map((p) => p.id))
  const results: Product[] = found?.items ?? []

  function add(p: Product) {
    if (chosenIds.has(p.id)) return
    setChosen([...chosen, {
      id: p.id, name: p.name, status: p.status,
      basePrice: String(p.basePrice), imageUrl: p.images?.[0]?.url ?? null,
    }])
  }

  function move(index: number, delta: number) {
    const target = index + delta
    if (target < 0 || target >= chosen.length) return
    const next = [...chosen]
    ;[next[index], next[target]] = [next[target], next[index]]
    setChosen(next)
  }

  return (
    <div className="admin-page">
      <style>{`@media (max-width: 900px) { .coll-grid { grid-template-columns: 1fr !important; } }`}</style>

      <button style={{ ...btnSecondary, marginBottom: '1rem' }} onClick={onClose}>← Back to Collections</button>

      <div className="admin-page-header">
        <h1 style={{ fontFamily: 'var(--font-heading)', fontSize: '1.75rem', fontWeight: 400, color: 'var(--color-text)', margin: 0 }}>
          {isEdit ? name || 'Collection' : 'New Collection'}
        </h1>
        <button
          style={{ ...btnPrimary, opacity: !name.trim() || saveMut.isPending ? 0.5 : 1 }}
          disabled={!name.trim() || saveMut.isPending}
          onClick={() => saveMut.mutate()}
        >
          {saveMut.isPending ? 'Saving...' : 'Save'}
        </button>
      </div>

      {error && (
        <div style={{ marginBottom: '1rem', padding: '0.75rem 1rem', borderRadius: 'var(--radius-md)', background: 'var(--color-error-bg)', color: 'var(--color-error)', fontSize: '0.875rem' }}>{error}</div>
      )}

      <div className="coll-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
        <div style={{ ...cardStyle, padding: '1.25rem' }}>
          <h2 style={{ margin: '0 0 1rem', fontSize: '1rem', fontWeight: 600 }}>Details</h2>

          <div style={{ marginBottom: '1rem' }}>
            <label style={labelStyle} htmlFor="coll-name">Name</label>
            <input id="coll-name" style={inputStyle} value={name} onChange={(e) => setName(capInput(e, 'words'))} placeholder="Eid Edit 2026" />
            <p style={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)', margin: '0.25rem 0 0' }}>
              The URL is made from this. Renaming changes the URL, so anything already linking to it would need updating.
            </p>
          </div>

          <div style={{ marginBottom: '1rem' }}>
            <label style={labelStyle} htmlFor="coll-desc">Description</label>
            <textarea id="coll-desc" rows={3} style={{ ...inputStyle, resize: 'vertical' }} value={description} onChange={(e) => setDescription(capInput(e, 'first'))} />
          </div>

          <div style={{ marginBottom: '1rem' }}>
            <label style={labelStyle}>Cover image</label>
            <ImageUploadInput value={imageUrl} onChange={setImageUrl} aspectRatio="16/9" />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '1rem' }}>
            <div>
              <label style={labelStyle} htmlFor="coll-from">Live from</label>
              <input id="coll-from" type="datetime-local" style={inputStyle} value={validFrom} onChange={(e) => setValidFrom(e.target.value)} />
            </div>
            <div>
              <label style={labelStyle} htmlFor="coll-to">Live until</label>
              <input id="coll-to" type="datetime-local" style={inputStyle} value={validTo} onChange={(e) => setValidTo(e.target.value)} />
            </div>
          </div>
          <p style={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)', margin: '-0.5rem 0 1rem' }}>
            Leave both blank for a collection that is always live. A festival edit can appear and retire itself.
          </p>

          <div style={{ display: 'flex', gap: '1rem', alignItems: 'flex-end' }}>
            <div style={{ flex: 1 }}>
              <label style={labelStyle} htmlFor="coll-sort">Sort order</label>
              <input id="coll-sort" type="number" min={0} style={inputStyle} value={sortOrder} onChange={(e) => setSortOrder(e.target.value)} />
            </div>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', minHeight: '2.75rem', cursor: 'pointer', fontWeight: 500 }}>
              <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
              Active
            </label>
          </div>
        </div>

        <div style={{ ...cardStyle, padding: '1.25rem' }}>
          <h2 style={{ margin: '0 0 0.25rem', fontSize: '1rem', fontWeight: 600 }}>
            Products <span style={{ color: 'var(--color-text-muted)', fontWeight: 400 }}>({chosen.length})</span>
          </h2>
          {/* The ordering is the whole point of a collection over a tag. */}
          <p style={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)', margin: '0 0 1rem' }}>
            Customers see them in this order. Only published products appear on the public page.
          </p>

          {chosen.length === 0 ? (
            <p style={{ color: 'var(--color-text-muted)', fontSize: '0.875rem', padding: '1rem 0' }}>Nothing added yet.</p>
          ) : (
            <div style={{ marginBottom: '1rem' }}>
              {chosen.map((p, i) => (
                <div key={p.id} style={{ display: 'flex', alignItems: 'center', gap: '0.625rem', padding: '0.5rem 0', borderTop: i === 0 ? 'none' : '1px solid var(--color-border)' }}>
                  <span style={{ width: '1.5rem', textAlign: 'right', fontSize: '0.8125rem', color: 'var(--color-text-muted)' }}>{i + 1}</span>
                  {p.imageUrl
                    ? <img src={p.imageUrl} alt="" style={{ width: 36, height: 36, objectFit: 'cover', borderRadius: 'var(--radius-sm)' }} />
                    : <div style={{ width: 36, height: 36, borderRadius: 'var(--radius-sm)', background: 'var(--color-surface-raised)' }} />}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: '0.875rem', fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</div>
                    {/* Drafts are shown with a badge rather than hidden — otherwise
                        an admin cannot see why something they added is missing. */}
                    {p.status && p.status !== 'published' && (
                      <span style={{ fontSize: '0.6875rem', fontWeight: 600, color: 'var(--color-warning)' }}>{p.status} — not shown publicly</span>
                    )}
                  </div>
                  <button style={{ ...btnSecondary, padding: '0.25rem 0.5rem', minHeight: 'auto' }} disabled={i === 0} onClick={() => move(i, -1)} aria-label="Move up">↑</button>
                  <button style={{ ...btnSecondary, padding: '0.25rem 0.5rem', minHeight: 'auto' }} disabled={i === chosen.length - 1} onClick={() => move(i, 1)} aria-label="Move down">↓</button>
                  <button style={{ ...btnSecondary, padding: '0.25rem 0.5rem', minHeight: 'auto', color: 'var(--color-error)' }} onClick={() => setChosen(chosen.filter((x) => x.id !== p.id))} aria-label="Remove">×</button>
                </div>
              ))}
            </div>
          )}

          <label style={labelStyle} htmlFor="coll-add">Add a product</label>
          <input
            id="coll-add"
            type="search"
            style={inputStyle}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by product name…"
          />
          <div style={{ border: '1px solid var(--color-border)', borderTop: 'none', maxHeight: '16rem', overflowY: 'auto' }} aria-live="polite">
            {!found && searching ? (
              <p style={{ margin: 0, padding: '0.625rem 0.75rem', fontSize: '0.8125rem', color: 'var(--color-text-secondary)' }}>Searching…</p>
            ) : results.length === 0 ? (
              <p style={{ margin: 0, padding: '0.625rem 0.75rem', fontSize: '0.8125rem', color: 'var(--color-text-secondary)' }}>
                {debounced ? `No products match "${debounced}".` : 'No products yet.'}
              </p>
            ) : (
              results.map((p) => {
                const added = chosenIds.has(p.id)
                return (
                  <button
                    key={p.id}
                    type="button"
                    disabled={added}
                    onClick={() => add(p)}
                    style={{
                      display: 'flex', alignItems: 'center', gap: '0.625rem', width: '100%', textAlign: 'left',
                      padding: '0.5rem 0.75rem', border: 'none', borderBottom: '1px solid var(--color-border)',
                      background: 'white', cursor: added ? 'default' : 'pointer', fontFamily: 'var(--font-body)',
                      color: added ? 'var(--color-text-muted)' : 'var(--color-text)', fontSize: '0.875rem',
                    }}
                  >
                    {p.images?.[0]?.url
                      ? <img src={p.images[0].url} alt="" style={{ width: 28, height: 28, objectFit: 'cover', borderRadius: 'var(--radius-sm)' }} />
                      : <span style={{ width: 28, height: 28, borderRadius: 'var(--radius-sm)', background: 'var(--color-surface-raised)', flexShrink: 0 }} />}
                    <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {p.name}{p.status !== 'published' ? ` (${p.status})` : ''}
                    </span>
                    <span style={{ ...btnType, color: added ? 'var(--color-text-muted)' : 'var(--color-primary)' }}>{added ? 'Added' : '+ Add'}</span>
                  </button>
                )
              })
            )}
          </div>
          <p style={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)', margin: '0.25rem 0 0' }}>
            {debounced ? `Showing up to ${PICKER_LIMIT} matches.` : `Showing the ${PICKER_LIMIT} newest — search to find any product.`}
          </p>
        </div>
      </div>
    </div>
  )
}
