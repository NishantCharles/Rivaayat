import { useState, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { adminService } from '@/services/admin.service'
import type { Voucher } from '@/services/admin.service'
import Pagination from '@/components/admin/Pagination'
import ConfirmModal from '@/components/admin/ConfirmModal'
import { getErrorMessage } from '@/lib/error'
import { btnType, labelType } from '@/lib/ui'
import { usePageClamp } from '@/lib/usePageClamp'
import ListError from '@/components/admin/ListError'

const inputStyle: React.CSSProperties = { width: '100%', padding: '0.625rem 0.75rem', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)', fontSize: '0.9375rem', outline: 'none', fontFamily: 'var(--font-body)', boxSizing: 'border-box', background: 'white' }
const labelStyle: React.CSSProperties = { fontSize: '0.8125rem', fontWeight: 600, color: 'var(--color-text)', marginBottom: '0.375rem', display: 'block', ...labelType }
const cardStyle: React.CSSProperties = { background: 'white', borderRadius: 'var(--radius-lg)', boxShadow: 'var(--shadow-sm)', overflow: 'hidden', marginBottom: '1.5rem' }
const btnPrimary: React.CSSProperties = { background: 'var(--color-primary)', color: 'white', padding: '0.625rem 1.25rem', borderRadius: 'var(--radius-md)', fontWeight: 600, border: 'none', cursor: 'pointer', fontSize: '0.9375rem', fontFamily: 'var(--font-body)', ...btnType }
const btnSecondary: React.CSSProperties = { background: 'transparent', color: 'var(--color-text)', padding: '0.625rem 1.25rem', borderRadius: 'var(--radius-md)', fontWeight: 600, border: '1px solid var(--color-border)', cursor: 'pointer', fontSize: '0.9375rem', fontFamily: 'var(--font-body)', ...btnType }
const btnDanger: React.CSSProperties = { background: 'var(--color-error)', color: 'white', padding: '0.375rem 0.75rem', borderRadius: 'var(--radius-md)', fontWeight: 600, border: 'none', cursor: 'pointer', fontSize: '0.8125rem', fontFamily: 'var(--font-body)', ...btnType }
const thStyle: React.CSSProperties = { padding: '0.75rem 1rem', background: 'var(--color-surface-raised)', textAlign: 'left', fontSize: '0.8125rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap' }
const tdStyle: React.CSSProperties = { padding: '0.75rem 1rem', borderBottom: '1px solid var(--color-border)', fontSize: '0.9375rem', verticalAlign: 'middle' }

const overlayStyle: React.CSSProperties = { position: 'fixed', inset: 0, background: 'rgb(26 23 20 / 0.45)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }
const modalStyle: React.CSSProperties = { background: 'white', borderRadius: 'var(--radius-lg)', boxShadow: 'var(--shadow-xl)', width: '100%', maxWidth: '640px', maxHeight: '90vh', overflowY: 'auto', display: 'flex', flexDirection: 'column' }
const modalHeaderStyle: React.CSSProperties = { padding: '1.25rem 1.5rem', borderBottom: '1px solid var(--color-border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', position: 'sticky', top: 0, background: 'white', zIndex: 1 }

/** An ISO instant as the admin's own calendar date (yyyy-mm-dd) for a date input. */
function localDate(iso: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/**
 * A picked date as the instant it starts or ends in the admin's timezone.
 *
 * ⚠️ A bare "2026-12-31" is read as midnight UTC, so a voucher "valid to the
 * 31st" stopped working at 05:30 that morning in India. The end date now runs to
 * the last second of that day, and the start date from its first.
 */
function dayBoundary(date: string, edge: 'start' | 'end'): string {
  return new Date(`${date}T${edge === 'start' ? '00:00:00' : '23:59:59'}`).toISOString()
}

function VoucherStatusBadge({ v }: { v: Voucher }) {
  const isExpired = v.validTo ? new Date(v.validTo) < new Date() : false
  const isScheduled = v.validFrom ? new Date(v.validFrom) > new Date() : false
  if (isScheduled && v.isActive && !isExpired) return <span style={{ display: 'inline-block', padding: '0.2rem 0.5rem', borderRadius: 'var(--radius-full)', fontSize: '0.6875rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', background: 'var(--color-indigo-bg)', color: 'var(--color-indigo)' }}>Scheduled</span>
  if (isExpired) return <span style={{ display: 'inline-block', padding: '0.2rem 0.5rem', borderRadius: 'var(--radius-full)', fontSize: '0.6875rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', background: 'var(--color-marigold-bg)', color: 'var(--color-marigold-text)' }}>Expired</span>
  return <span style={{ display: 'inline-block', padding: '0.2rem 0.5rem', borderRadius: 'var(--radius-full)', fontSize: '0.6875rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', background: v.isActive ? 'var(--color-success-bg)' : 'var(--color-surface-raised)', color: v.isActive ? 'var(--color-success)' : 'var(--color-text-muted)' }}>{v.isActive ? 'Active' : 'Inactive'}</span>
}

const LIMIT = 10

export default function AdminVouchersPage() {
  const qc = useQueryClient()
  const [page, setPage] = useState(1)
  const [confirmId, setConfirmId] = useState<string | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [code, setCode] = useState('')
  const [discountType, setDiscountType] = useState<'percentage' | 'fixed'>('percentage')
  const [value, setValue] = useState('')
  const [minimumOrderAmount, setMinimumOrderAmount] = useState('')
  const [usageLimit, setUsageLimit] = useState('')
  const [maxDiscountAmount, setMaxDiscountAmount] = useState('')
  const [perUserLimit, setPerUserLimit] = useState('')
  const [isActive, setIsActive] = useState(true)
  const [validFrom, setValidFrom] = useState('')
  const [validTo, setValidTo] = useState('')
  const [extraErr, setExtraErr] = useState('')
  const [codeErr, setCodeErr] = useState('')
  const [valueErr, setValueErr] = useState('')
  const [usageLimitErr, setUsageLimitErr] = useState('')
  const [minAmountErr, setMinAmountErr] = useState('')
  const [formError, setFormError] = useState('')

  const { data, isLoading, isError, error: loadError, refetch } = useQuery({
    queryKey: ['admin', 'vouchers', page],
    queryFn: () => adminService.vouchers.getAll(page, LIMIT),
  })

  const vouchers = data?.items ?? []
  const totalPages = data?.totalPages ?? 1
  const total = data?.total ?? 0
  // The pager is hidden while the list is empty, so the clamp is called here.
  usePageClamp(page, totalPages, total, setPage)

  function resetForm() {
    setShowForm(false)
    setEditingId(null)
    setCode('')
    setDiscountType('percentage')
    setValue('')
    setMinimumOrderAmount('')
    setUsageLimit('')
    setMaxDiscountAmount('')
    setPerUserLimit('')
    setIsActive(true)
    setValidFrom('')
    setValidTo('')
    setExtraErr('')
    setCodeErr('')
    setValueErr('')
    setUsageLimitErr('')
    setMinAmountErr('')
    setFormError('')
  }

  const onSuccess = () => {
    qc.invalidateQueries({ queryKey: ['admin', 'vouchers'] })
    resetForm()
  }

  const onError = (err: unknown) => setFormError(getErrorMessage(err))

  /**
   * ⚠️ Empty optional fields are sent as `null`, never left out. On an edit an
   * omitted field means "unchanged" to the API, so clearing an expiry or a
   * limit used to leave the old one in place.
   */
  function buildPayload() {
    return {
      code,
      discountType,
      value: parseFloat(value),
      minimumOrderAmount: minimumOrderAmount ? parseFloat(minimumOrderAmount) : null,
      // A cap only means something on a percentage.
      maxDiscountAmount: discountType === 'percentage' && maxDiscountAmount ? parseFloat(maxDiscountAmount) : null,
      usageLimit: usageLimit ? parseInt(usageLimit, 10) : null,
      perUserLimit: perUserLimit ? parseInt(perUserLimit, 10) : null,
      isActive,
      validFrom: validFrom ? dayBoundary(validFrom, 'start') : null,
      validTo: validTo ? dayBoundary(validTo, 'end') : null,
    }
  }

  const createMut = useMutation({ mutationFn: () => adminService.vouchers.create(buildPayload()), onSuccess, onError })
  const updateMut = useMutation({ mutationFn: () => adminService.vouchers.update(editingId!, buildPayload()), onSuccess, onError })
  const removeMut = useMutation({
    mutationFn: (id: string) => adminService.vouchers.remove(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin', 'vouchers'] }); setConfirmId(null) },
  })

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    let hasErr = false
    if (!code.trim()) { setCodeErr('This field is required.'); hasErr = true }
    // 2–50 like the API (a longer code made through the API could not be saved here).
    else if (!/^[A-Z0-9][A-Z0-9\-_]{1,49}$/.test(code.trim())) { setCodeErr('2–50 characters: uppercase letters, digits, hyphens and underscores only.'); hasErr = true }
    else setCodeErr('')
    const numVal = parseFloat(value)
    if (!value.trim()) { setValueErr('This field is required.'); hasErr = true }
    else if (isNaN(numVal) || numVal <= 0) { setValueErr('Must be a positive number.'); hasErr = true }
    else if (discountType === 'percentage' && numVal > 100) { setValueErr('Percentage cannot exceed 100%.'); hasErr = true }
    else setValueErr('')
    if (usageLimit.trim()) {
      const ul = parseInt(usageLimit.trim(), 10)
      if (!/^\d+$/.test(usageLimit.trim()) || ul < 1) { setUsageLimitErr('Must be a positive whole number.'); hasErr = true }
      else setUsageLimitErr('')
    } else setUsageLimitErr('')
    if (minimumOrderAmount.trim()) {
      const ma = parseFloat(minimumOrderAmount)
      if (isNaN(ma) || ma < 0) { setMinAmountErr('Must be 0 or more.'); hasErr = true }
      else setMinAmountErr('')
    } else setMinAmountErr('')
    let extra = ''
    if (perUserLimit.trim() && (!/^\d+$/.test(perUserLimit.trim()) || parseInt(perUserLimit, 10) < 1)) extra = 'Uses per customer must be a positive whole number.'
    else if (discountType === 'percentage' && maxDiscountAmount.trim() && !(parseFloat(maxDiscountAmount) >= 1)) extra = 'Maximum discount must be at least ₹1.'
    else if (validFrom && validTo && validTo < validFrom) extra = 'The expiry date must be on or after the start date.'
    setExtraErr(extra)
    if (extra) hasErr = true
    if (hasErr) return
    if (editingId) updateMut.mutate()
    else createMut.mutate()
  }

  function handleEdit(v: Voucher) {
    setEditingId(v.id)
    setCode(v.code)
    setDiscountType(v.discountType)
    setValue(String(v.value))
    setMinimumOrderAmount(v.minimumOrderAmount != null ? String(v.minimumOrderAmount) : '')
    setUsageLimit(v.usageLimit != null ? String(v.usageLimit) : '')
    setMaxDiscountAmount(v.maxDiscountAmount != null ? String(Number(v.maxDiscountAmount)) : '')
    setPerUserLimit(v.perUserLimit != null ? String(v.perUserLimit) : '')
    setIsActive(v.isActive)
    setValidFrom(localDate(v.validFrom))
    setValidTo(localDate(v.validTo))
    setExtraErr('')
    setFormError('')
    setShowForm(true)
  }

  function handleDelete(id: string) {
    setConfirmId(id)
  }

  const isPending = createMut.isPending || updateMut.isPending

  useEffect(() => {
    if (!showForm) return
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') resetForm() }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [showForm])

  return (
    <div className="admin-page">
      <div className="admin-page-header">
        <h1 style={{ fontFamily: 'var(--font-heading)', fontSize: '1.75rem', fontWeight: 400, color: 'var(--color-text)', margin: 0 }}>Vouchers</h1>
        <button style={btnPrimary} onClick={() => { resetForm(); setShowForm(true) }}>Add New</button>
      </div>

      <ConfirmModal
        isOpen={!!confirmId}
        title="Delete Voucher"
        message="Are you sure you want to delete this voucher? This action cannot be undone."
        isPending={removeMut.isPending}
        error={removeMut.isError ? getErrorMessage(removeMut.error) : undefined}
        onConfirm={() => removeMut.mutate(confirmId!)}
        onCancel={() => { setConfirmId(null); removeMut.reset() }}/>

      {showForm && (
        <div style={overlayStyle} onClick={resetForm}>
          <div style={modalStyle} onClick={e => e.stopPropagation()}>
            <div style={modalHeaderStyle}>
              <span style={{ fontWeight: 700, fontSize: '1rem', color: 'var(--color-text)' }}>{editingId ? 'Edit Voucher' : 'New Voucher'}</span>
              <button type="button" onClick={resetForm} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '1.5rem', lineHeight: 1, color: 'var(--color-text-secondary)', padding: '0.25rem 0.5rem' }}>×</button>
            </div>
            <form onSubmit={handleSubmit} noValidate style={{ padding: '1.5rem' }}>
              <div className="admin-form-grid">
                <div>
                  <label style={labelStyle}>Code <span style={{ color: 'var(--color-error)', marginLeft: '0.2rem' }}>*</span></label>
                  <input style={inputStyle} value={code} maxLength={50} onChange={e => { setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9\-_]/g, '')); setCodeErr('') }} placeholder="SAVE10" />
                  {codeErr && <p style={{ color: 'var(--color-error)', fontSize: '0.75rem', marginTop: '0.25rem', marginBottom: 0 }}>{codeErr}</p>}
                </div>
                <div>
                  <label style={labelStyle}>Discount Type</label>
                  <select style={inputStyle} value={discountType} onChange={e => setDiscountType(e.target.value as 'percentage' | 'fixed')}>
                    <option value="percentage">Percentage (%)</option>
                    <option value="fixed">Fixed (₹)</option>
                  </select>
                </div>
                <div>
                  <label style={labelStyle}>Value <span style={{ color: 'var(--color-error)', marginLeft: '0.2rem' }}>*</span> {discountType === 'percentage' ? '(%)' : '(₹)'}</label>
                  <input
                    style={inputStyle}
                    type="number"
                    min="0"
                    max={discountType === 'percentage' ? 100 : undefined}
                    step="0.01"
                    value={value}
                    onChange={e => { setValue(e.target.value); setValueErr('') }}
                    placeholder={discountType === 'percentage' ? '1–100' : '0'}
                  />
                  {valueErr && <p style={{ color: 'var(--color-error)', fontSize: '0.75rem', marginTop: '0.25rem', marginBottom: 0 }}>{valueErr}</p>}
                </div>
                <div>
                  <label style={labelStyle}>Minimum Order Amount (₹)</label>
                  <input style={inputStyle} type="number" min="0" value={minimumOrderAmount} onChange={e => { setMinimumOrderAmount(e.target.value); setMinAmountErr('') }} placeholder="Optional" />
                  {minAmountErr && <p style={{ color: 'var(--color-error)', fontSize: '0.75rem', marginTop: '0.25rem', marginBottom: 0 }}>{minAmountErr}</p>}
                </div>
                <div>
                  <label style={labelStyle}>Usage Limit</label>
                  <input style={inputStyle} type="number" min="1" step="1" value={usageLimit} onChange={e => { setUsageLimit(e.target.value); setUsageLimitErr('') }} placeholder="Leave blank for unlimited" />
                  {usageLimitErr && <p style={{ color: 'var(--color-error)', fontSize: '0.75rem', marginTop: '0.25rem', marginBottom: 0 }}>{usageLimitErr}</p>}
                </div>
                {discountType === 'percentage' && (
                  <div>
                    <label style={labelStyle}>Maximum Discount (₹)</label>
                    <input style={inputStyle} type="number" min="1" value={maxDiscountAmount} onChange={e => { setMaxDiscountAmount(e.target.value); setExtraErr('') }} placeholder="Leave blank for no cap" />
                  </div>
                )}
                <div>
                  <label style={labelStyle}>Uses Per Customer</label>
                  <input style={inputStyle} type="number" min="1" step="1" value={perUserLimit} onChange={e => { setPerUserLimit(e.target.value); setExtraErr('') }} placeholder="Leave blank for unlimited" />
                </div>
                <div>
                  <label style={labelStyle}>Valid From</label>
                  <input style={inputStyle} type="date" value={validFrom} onChange={e => { setValidFrom(e.target.value); setExtraErr('') }} />
                </div>
                <div>
                  <label style={labelStyle}>Valid To (Expiry)</label>
                  <input style={inputStyle} type="date" value={validTo} onChange={e => { setValidTo(e.target.value); setExtraErr('') }} />
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <input type="checkbox" id="voucher-active" checked={isActive} onChange={e => setIsActive(e.target.checked)} style={{ width: 16, height: 16, cursor: 'pointer' }} />
                  <label htmlFor="voucher-active" style={{ ...labelStyle, margin: 0, cursor: 'pointer' }}>Is Active</label>
                </div>
              </div>
              {extraErr && <p style={{ color: 'var(--color-error)', fontSize: '0.8125rem', marginTop: '0.75rem', marginBottom: 0 }}>{extraErr}</p>}
              {formError && (
                <p style={{ color: 'var(--color-error)', fontSize: '0.875rem', marginTop: '1rem', marginBottom: 0, padding: '0.625rem 0.75rem', background: 'var(--color-error-bg)', borderRadius: 'var(--radius-md)' }}>
                  {formError}
                </p>
              )}
              <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1.25rem' }}>
                <button type="submit" style={btnPrimary} disabled={isPending}>{isPending ? 'Saving...' : 'Save'}</button>
                <button type="button" style={btnSecondary} onClick={resetForm}>Cancel</button>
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
        ) : vouchers.length === 0 ? (
          <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--color-text-secondary)' }}>No vouchers found.</div>
        ) : (
          <>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr>
                    <th style={thStyle}>Code</th>
                    <th style={thStyle}>Type</th>
                    <th style={thStyle}>Value</th>
                    <th style={thStyle}>Min Order</th>
                    <th style={thStyle}>Uses</th>
                    <th style={thStyle}>Expires</th>
                    <th style={thStyle}>Status</th>
                    <th style={thStyle}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {vouchers.map(v => (
                    <tr key={v.id}>
                      <td style={tdStyle}>
                        <code style={{ fontFamily: 'monospace', fontWeight: 700, fontSize: '0.9375rem', background: 'var(--color-surface-raised)', padding: '0.2rem 0.5rem', borderRadius: 'var(--radius-md)' }}>{v.code}</code>
                      </td>
                      <td style={{ ...tdStyle, color: 'var(--color-text-secondary)' }}>{v.discountType === 'percentage' ? '% Percentage' : '₹ Fixed'}</td>
                      <td style={tdStyle}>
                        {v.discountType === 'percentage' ? `${v.value}%` : `₹ ${v.value}`}
                        {v.discountType === 'percentage' && v.maxDiscountAmount != null && (
                          <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>up to ₹ {Number(v.maxDiscountAmount)}</div>
                        )}
                      </td>
                      <td style={{ ...tdStyle, color: 'var(--color-text-secondary)' }}>{v.minimumOrderAmount ? `₹ ${v.minimumOrderAmount}` : '—'}</td>
                      <td style={{ ...tdStyle, color: 'var(--color-text-secondary)' }}>
                        {v.usedCount ?? 0} / {v.usageLimit ?? '∞'}
                        {v.perUserLimit != null && <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>{v.perUserLimit} per customer</div>}
                      </td>
                      <td style={{ ...tdStyle, color: 'var(--color-text-secondary)', fontSize: '0.875rem' }}>{v.validTo ? new Date(v.validTo).toLocaleDateString() : 'Never'}</td>
                      <td style={tdStyle}><VoucherStatusBadge v={v} /></td>
                      <td style={tdStyle}>
                        <div style={{ display: 'flex', gap: '0.5rem' }}>
                          <button style={{ ...btnSecondary, padding: '0.375rem 0.75rem', fontSize: '0.8125rem' }} onClick={() => handleEdit(v)}>Edit</button>
                          <button style={btnDanger} onClick={() => handleDelete(v.id)}>Delete</button>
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
