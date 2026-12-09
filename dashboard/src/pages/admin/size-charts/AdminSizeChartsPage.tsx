import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { adminService } from '@/services/admin.service'
import type { SizeChart } from '@/services/admin.service'
import Pagination from '@/components/admin/Pagination'
import ConfirmModal from '@/components/admin/ConfirmModal'
import { getErrorMessage } from '@/lib/error'
import { btnType, labelType } from '@/lib/ui'
import ListError from '@/components/admin/ListError'

const cardStyle: React.CSSProperties = { background: 'white', borderRadius: 'var(--radius-lg)', boxShadow: 'var(--shadow-sm)', overflow: 'hidden', marginBottom: '1.5rem' }
const inputStyle: React.CSSProperties = { width: '100%', padding: '0.625rem 0.75rem', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)', fontSize: '0.9375rem', outline: 'none', fontFamily: 'var(--font-body)', boxSizing: 'border-box', background: 'white', minHeight: '2.75rem' }
const labelStyle: React.CSSProperties = { fontSize: '0.8125rem', fontWeight: 600, color: 'var(--color-text)', marginBottom: '0.375rem', display: 'block', ...labelType }
const btnPrimary: React.CSSProperties = { background: 'var(--color-primary)', color: 'white', padding: '0.625rem 1.25rem', borderRadius: 'var(--radius-md)', fontWeight: 600, border: 'none', cursor: 'pointer', fontSize: '0.9375rem', fontFamily: 'var(--font-body)', minHeight: '2.75rem', ...btnType }
const btnSmall: React.CSSProperties = { background: 'transparent', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)', padding: '0.5rem 0.75rem', fontSize: '0.8125rem', cursor: 'pointer', fontFamily: 'var(--font-body)', color: 'var(--color-text)', minHeight: '2.75rem', ...btnType }
const btnDanger: React.CSSProperties = { ...btnSmall, color: 'var(--color-error)', borderColor: 'var(--color-error-border)', ...btnType }
const thStyle: React.CSSProperties = { padding: '0.75rem 0.875rem', background: 'var(--color-surface-raised)', textAlign: 'left', fontSize: '0.75rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap' }
const tdStyle: React.CSSProperties = { padding: '0.75rem 0.875rem', borderBottom: '1px solid var(--color-border)', fontSize: '0.9375rem', verticalAlign: 'middle', whiteSpace: 'nowrap' }
const overlayStyle: React.CSSProperties = { position: 'fixed', inset: 0, background: 'rgb(26 23 20 / 0.45)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }
const modalStyle: React.CSSProperties = { background: 'white', borderRadius: 'var(--radius-lg)', boxShadow: 'var(--shadow-xl)', width: '100%', maxWidth: '560px', maxHeight: '92vh', overflowY: 'auto' }

const LIMIT = 15

/** The measurement columns, so the table and the form stay in step. */
const MEASURES = [
  { key: 'chest', label: 'Chest' },
  { key: 'waist', label: 'Waist' },
  { key: 'hip', label: 'Hip' },
  { key: 'shoulder', label: 'Shoulder' },
  { key: 'sleeve', label: 'Sleeve' },
  { key: 'length', label: 'Length' },
] as const

type MeasureKey = (typeof MEASURES)[number]['key']

/* The columns are DECIMAL(5,1) and sort_order is INT. A value past those used
   to reach MySQL, fail there as a 500 and show only "Something went wrong", so
   the same bounds are checked here (and in the API's DTO) with a real message. */
const MAX_MEASURE = 9999.9
const MAX_SORT_ORDER = 2147483647
const MEASURE_RE = /^\d+(\.\d)?$/

/** '' when the measurement is blank (allowed) or valid, else the message to show. */
function measureError(raw: string): string {
  const v = raw.trim()
  if (!v) return ''
  if (!MEASURE_RE.test(v)) return 'Enter a number, e.g. 38 or 38.5 (one decimal place).'
  if (Number(v) > MAX_MEASURE) return `Must be ${MAX_MEASURE} or less.`
  return ''
}

const NO_MEASURE_ERRORS: Record<MeasureKey, string> = {
  chest: '', waist: '', hip: '', shoulder: '', sleeve: '', length: '',
}

/**
 * Size chart rows — one per size, per category.
 *
 * Measurements are in inches and every one is optional: a waistcoat chart has
 * no sleeve length, and forcing a zero there would read as a real measurement.
 * Blank cells show as "—".
 */
export default function AdminSizeChartsPage() {
  const qc = useQueryClient()
  const [page, setPage] = useState(1)
  const [categoryFilter, setCategoryFilter] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [label, setLabel] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [sortOrder, setSortOrder] = useState('0')
  const [measures, setMeasures] = useState<Record<MeasureKey, string>>({
    chest: '', waist: '', hip: '', shoulder: '', sleeve: '', length: '',
  })
  const [formError, setFormError] = useState('')
  const [labelErr, setLabelErr] = useState('')
  const [sortErr, setSortErr] = useState('')
  const [measureErrs, setMeasureErrs] = useState<Record<MeasureKey, string>>(NO_MEASURE_ERRORS)
  const [confirmId, setConfirmId] = useState<string | null>(null)

  const { data: charts = [], isLoading, isError, error: loadError, refetch } = useQuery({
    queryKey: ['admin', 'size-charts'],
    queryFn: () => adminService.sizeCharts.getAll(),
  })

  // No `= []` default: it would widen the type to `never[] | Paginated<...>`
  // and `.items` would stop resolving
  const { data: categories } = useQuery({
    queryKey: ['admin', 'categories', 'all'],
    queryFn: () => adminService.categories.listAll(),
  })

  // categories.getAll is paginated; limit 100 is well past the handful this
  // shop has, and a size chart picker needs all of them at once
  const categoryList = categories?.items ?? []
  const categoryName = (id: string | null) =>
    id ? (categoryList.find((c) => c.id === id)?.name ?? '—') : 'All categories'

  const filtered = categoryFilter ? charts.filter((c) => c.categoryId === categoryFilter) : charts
  const totalPages = Math.max(1, Math.ceil(filtered.length / LIMIT))
  const safePage = Math.min(page, totalPages)
  const visible = filtered.slice((safePage - 1) * LIMIT, safePage * LIMIT)

  function openCreate() {
    setEditingId(null); setLabel(''); setCategoryId(''); setSortOrder('0')
    setMeasures({ chest: '', waist: '', hip: '', shoulder: '', sleeve: '', length: '' })
    setFormError(''); setLabelErr(''); setSortErr(''); setMeasureErrs(NO_MEASURE_ERRORS); setShowForm(true)
  }

  function openEdit(c: SizeChart) {
    setEditingId(c.id); setLabel(c.label); setCategoryId(c.categoryId ?? ''); setSortOrder(String(c.sortOrder ?? 0))
    setMeasures({
      chest: c.chest?.toString() ?? '', waist: c.waist?.toString() ?? '', hip: c.hip?.toString() ?? '',
      shoulder: c.shoulder?.toString() ?? '', sleeve: c.sleeve?.toString() ?? '', length: c.length?.toString() ?? '',
    })
    setFormError(''); setLabelErr(''); setSortErr(''); setMeasureErrs(NO_MEASURE_ERRORS); setShowForm(true)
  }

  const saveMut = useMutation({
    mutationFn: () => {
      const payload: Record<string, unknown> = {
        label: label.trim(),
        sortOrder: parseInt(sortOrder, 10) || 0,
      }
      // "General" is sent as null, not left out: on an edit an omitted field
      // means "unchanged", so a chart could never be moved back to General.
      payload.categoryId = categoryId || null
      // A blank measurement is null, not 0 (the table shows "—" for "not
      // measured") — and sent, so clearing a value on an edit actually clears it.
      for (const { key } of MEASURES) {
        const raw = measures[key].trim()
        payload[key] = raw ? parseFloat(raw) : null
      }
      return editingId
        ? adminService.sizeCharts.update(editingId, payload)
        : adminService.sizeCharts.create(payload)
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin', 'size-charts'] }); setShowForm(false) },
    onError: (e: unknown) => setFormError(getErrorMessage(e)),
  })

  const deleteMut = useMutation({
    mutationFn: (id: string) => adminService.sizeCharts.remove(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin', 'size-charts'] }); setConfirmId(null) },
  })

  function submit(e: React.FormEvent) {
    e.preventDefault()
    setFormError('')
    let hasErr = false
    if (!label.trim()) { setLabelErr('Size label is required'); hasErr = true }
    else if (label.trim().length > 20) { setLabelErr('Size label must be 20 characters or fewer.'); hasErr = true }
    else setLabelErr('')
    const sort = sortOrder.trim()
    if (sort && (!/^\d+$/.test(sort) || Number(sort) > MAX_SORT_ORDER)) {
      setSortErr('Enter a whole number, 0 or more.'); hasErr = true
    } else setSortErr('')
    const errs = { ...NO_MEASURE_ERRORS }
    for (const { key } of MEASURES) {
      errs[key] = measureError(measures[key])
      if (errs[key]) hasErr = true
    }
    setMeasureErrs(errs)
    if (hasErr) return
    saveMut.mutate()
  }

  const target = charts.find((c) => c.id === confirmId)

  return (
    <div className="admin-page">
      <style>{`
        @media (max-width: 767px) { .sc-grid { grid-template-columns: 1fr 1fr !important; } }
      `}</style>

      <div className="admin-page-header">
        <div>
          <h1 style={{ fontFamily: 'var(--font-heading)', fontSize: '1.75rem', fontWeight: 400, color: 'var(--color-text)', margin: 0 }}>Size Charts</h1>
          <p style={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)', margin: '0.25rem 0 0' }}>
            Measurements in inches. Leave anything that does not apply blank.
          </p>
        </div>
        <button style={btnPrimary} onClick={openCreate}>+ New Size</button>
      </div>

      <div style={{ marginBottom: '1.25rem', maxWidth: '20rem' }}>
        <label style={labelStyle}>Category</label>
        <select style={inputStyle} value={categoryFilter} onChange={(e) => { setCategoryFilter(e.target.value); setPage(1) }}>
          <option value="">All categories</option>
          {categoryList.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </div>

      <div style={cardStyle}>
        {isError ? (
          <ListError error={loadError} onRetry={() => void refetch()} />
        ) : isLoading ? (
          <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--color-text-secondary)' }}>Loading size charts...</div>
        ) : visible.length === 0 ? (
          <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--color-text-secondary)' }}>
            {categoryFilter ? 'No sizes for that category.' : 'No size charts yet.'}
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  <th style={thStyle}>Size</th>
                  <th style={thStyle}>Category</th>
                  {MEASURES.map((m) => <th key={m.key} style={thStyle}>{m.label}</th>)}
                  <th style={thStyle}></th>
                </tr>
              </thead>
              <tbody>
                {visible.map((c) => (
                  <tr key={c.id}>
                    <td style={{ ...tdStyle, fontWeight: 600 }}>{c.label}</td>
                    <td style={{ ...tdStyle, fontSize: '0.875rem', color: 'var(--color-text-secondary)' }}>
                      {categoryName(c.categoryId)}
                    </td>
                    {MEASURES.map((m) => (
                      <td key={m.key} style={tdStyle}>
                        {c[m.key] ?? <span style={{ color: 'var(--color-text-muted)' }}>—</span>}
                      </td>
                    ))}
                    <td style={tdStyle}>
                      <div style={{ display: 'flex', gap: '0.5rem' }}>
                        <button style={btnSmall} onClick={() => openEdit(c)}>Edit</button>
                        <button style={btnDanger} onClick={() => setConfirmId(c.id)}>Delete</button>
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
                {editingId ? 'Edit Size' : 'New Size'}
              </h3>
            </div>
            <form onSubmit={submit} style={{ padding: '1.5rem' }}>
              {formError && (
                <div style={{ marginBottom: '1rem', padding: '0.75rem', borderRadius: 'var(--radius-md)', background: 'var(--color-error-bg)', color: 'var(--color-error)', fontSize: '0.875rem' }}>{formError}</div>
              )}

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1.25rem' }}>
                <div>
                  <label style={labelStyle}>Size label *</label>
                  <input
                    style={{ ...inputStyle, borderColor: labelErr ? 'var(--color-error)' : 'var(--color-border)' }}
                    value={label}
                    onChange={(e) => { setLabel(e.target.value); setLabelErr('') }}
                    placeholder="M"
                    autoFocus
                  />
                  {labelErr && <div style={{ color: 'var(--color-error)', fontSize: '0.8125rem', marginTop: '0.25rem' }}>{labelErr}</div>}
                </div>
                <div>
                  <label style={labelStyle}>Sort order</label>
                  <input
                    style={{ ...inputStyle, borderColor: sortErr ? 'var(--color-error)' : 'var(--color-border)' }}
                    value={sortOrder}
                    onChange={(e) => { setSortOrder(e.target.value); setSortErr('') }}
                    inputMode="numeric"
                  />
                  {sortErr && <div style={{ color: 'var(--color-error)', fontSize: '0.8125rem', marginTop: '0.25rem' }}>{sortErr}</div>}
                </div>
              </div>

              <div style={{ marginBottom: '1.25rem' }}>
                <label style={labelStyle}>Category</label>
                <select style={inputStyle} value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
                  <option value="">All categories</option>
                  {categoryList.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>

              <label style={{ ...labelStyle, marginBottom: '0.5rem' }}>Measurements (inches)</label>
              <div className="sc-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.75rem', marginBottom: '1.5rem' }}>
                {MEASURES.map((m) => (
                  <div key={m.key}>
                    <label style={{ ...labelStyle, fontSize: '0.75rem', fontWeight: 500 }}>{m.label}</label>
                    <input
                      style={{ ...inputStyle, borderColor: measureErrs[m.key] ? 'var(--color-error)' : 'var(--color-border)' }}
                      value={measures[m.key]}
                      onChange={(e) => {
                        setMeasures((prev) => ({ ...prev, [m.key]: e.target.value }))
                        setMeasureErrs((prev) => ({ ...prev, [m.key]: '' }))
                      }}
                      inputMode="decimal"
                      placeholder="—"
                    />
                    {measureErrs[m.key] && <div style={{ color: 'var(--color-error)', fontSize: '0.75rem', marginTop: '0.25rem' }}>{measureErrs[m.key]}</div>}
                  </div>
                ))}
              </div>

              <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
                <button type="button" style={btnSmall} onClick={() => setShowForm(false)}>Cancel</button>
                <button type="submit" style={{ ...btnPrimary, opacity: saveMut.isPending ? 0.6 : 1 }} disabled={saveMut.isPending}>
                  {saveMut.isPending ? 'Saving...' : editingId ? 'Save Changes' : 'Create Size'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={confirmId !== null}
        title="Delete size?"
        message={target ? `Size "${target.label}" will be removed from the chart.` : 'This size will be removed.'}
        confirmLabel="Delete"
        onCancel={() => { setConfirmId(null); deleteMut.reset() }}
        onConfirm={() => confirmId && deleteMut.mutate(confirmId)}
        isPending={deleteMut.isPending}
        error={deleteMut.isError ? getErrorMessage(deleteMut.error) : undefined}
      />
    </div>
  )
}
