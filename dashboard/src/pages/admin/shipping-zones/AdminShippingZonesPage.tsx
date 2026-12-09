import { useState, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { adminService } from '@/services/admin.service'
import type { ShippingZone } from '@/services/admin.service'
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
const tdStyle: React.CSSProperties = { padding: '0.75rem 1rem', borderBottom: '1px solid var(--color-border)', fontSize: '0.9375rem', verticalAlign: 'middle' }

const overlayStyle: React.CSSProperties = { position: 'fixed', inset: 0, background: 'rgb(26 23 20 / 0.45)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }
const modalStyle: React.CSSProperties = { background: 'white', borderRadius: 'var(--radius-lg)', boxShadow: 'var(--shadow-xl)', width: '100%', maxWidth: '600px', maxHeight: '90vh', overflowY: 'auto', display: 'flex', flexDirection: 'column' }
const modalHeaderStyle: React.CSSProperties = { padding: '1.25rem 1.5rem', borderBottom: '1px solid var(--color-border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', position: 'sticky', top: 0, background: 'white', zIndex: 1 }

const LIMIT = 10

/* rate and free_shipping_threshold are DECIMAL(12,2). A bigger number used to
   reach MySQL, fail there as a 500 and show only "Something went wrong", so the
   bound is checked here (and in the API's DTO) with a real message. */
const MAX_AMOUNT = 9999999999.99
const AMOUNT_RE = /^\d+(\.\d{1,2})?$/

/** '' when the amount is valid, else the message to show. Blank is the caller's call. */
function amountError(raw: string): string {
  const v = raw.trim()
  if (!AMOUNT_RE.test(v)) return 'Enter an amount in rupees, 0 or more, with up to 2 decimal places.'
  if (Number(v) > MAX_AMOUNT) return 'That amount is too large.'
  return ''
}

export default function AdminShippingZonesPage() {
  const qc = useQueryClient()
  const [page, setPage] = useState(1)
  const [confirmId, setConfirmId] = useState<string | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [countriesStr, setCountriesStr] = useState('')
  const [rate, setRate] = useState('')
  const [freeShippingThreshold, setFreeShippingThreshold] = useState('')
  const [nameErr, setNameErr] = useState('')
  const [rateErr, setRateErr] = useState('')
  const [thresholdErr, setThresholdErr] = useState('')
  const [formError, setFormError] = useState('')

  const { data, isLoading, isError, error: loadError, refetch } = useQuery({
    queryKey: ['admin', 'shipping-zones', page],
    queryFn: () => adminService.shippingZones.getAll(page, LIMIT),
  })

  const zones = data?.items ?? []
  const totalPages = data?.totalPages ?? 1
  const total = data?.total ?? 0
  // The pager is hidden while the list is empty, so the clamp is called here.
  usePageClamp(page, totalPages, total, setPage)

  function resetForm() {
    setShowForm(false)
    setEditingId(null)
    setName('')
    setCountriesStr('')
    setRate('')
    setFreeShippingThreshold('')
    setNameErr('')
    setRateErr('')
    setThresholdErr('')
    setFormError('')
  }

  const onSuccess = () => {
    qc.invalidateQueries({ queryKey: ['admin', 'shipping-zones'] })
    resetForm()
  }

  const onError = (err: unknown) => setFormError(getErrorMessage(err))

  function buildPayload() {
    const countries = countriesStr.split(',').map(c => c.trim()).filter(Boolean)
    return {
      name,
      countries,
      rate: parseFloat(rate),
      // null, not undefined: on an edit an omitted field means "unchanged", so a
      // cleared threshold used to keep free shipping on forever.
      freeShippingThreshold: freeShippingThreshold ? parseFloat(freeShippingThreshold) : null,
    }
  }

  const createMut = useMutation({ mutationFn: () => adminService.shippingZones.create(buildPayload()), onSuccess, onError })
  const updateMut = useMutation({ mutationFn: () => adminService.shippingZones.update(editingId!, buildPayload()), onSuccess, onError })
  const removeMut = useMutation({
    mutationFn: (id: string) => adminService.shippingZones.remove(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin', 'shipping-zones'] }); setConfirmId(null) },
  })

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    let hasErr = false
    if (!name.trim()) { setNameErr('This field is required.'); hasErr = true } else setNameErr('')
    if (!rate.trim()) { setRateErr('This field is required.'); hasErr = true }
    else if (amountError(rate)) { setRateErr(amountError(rate)); hasErr = true }
    else setRateErr('')
    if (freeShippingThreshold.trim() && amountError(freeShippingThreshold)) {
      setThresholdErr(amountError(freeShippingThreshold)); hasErr = true
    } else setThresholdErr('')
    if (hasErr) return
    setFormError('')
    if (editingId) updateMut.mutate()
    else createMut.mutate()
  }

  function handleEdit(z: ShippingZone) {
    setEditingId(z.id)
    setName(z.name)
    setCountriesStr(z.countries.join(', '))
    setRate(String(z.rate))
    setFreeShippingThreshold(z.freeShippingThreshold != null ? String(z.freeShippingThreshold) : '')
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
        <h1 style={{ fontFamily: 'var(--font-heading)', fontSize: '1.75rem', fontWeight: 400, color: 'var(--color-text)', margin: 0 }}>Shipping Zones</h1>
        <button style={btnPrimary} onClick={() => { resetForm(); setShowForm(true) }}>Add New</button>
      </div>

      <ConfirmModal
        isOpen={!!confirmId}
        title="Delete Shipping Zone"
        message="Are you sure you want to delete this shipping zone? This action cannot be undone."
        isPending={removeMut.isPending}
        error={removeMut.isError ? getErrorMessage(removeMut.error) : undefined}
        onConfirm={() => removeMut.mutate(confirmId!)}
        onCancel={() => { setConfirmId(null); removeMut.reset() }}/>

      {showForm && (
        <div style={overlayStyle} onClick={resetForm}>
          <div style={modalStyle} onClick={e => e.stopPropagation()}>
            <div style={modalHeaderStyle}>
              <span style={{ fontWeight: 700, fontSize: '1rem', color: 'var(--color-text)' }}>{editingId ? 'Edit Shipping Zone' : 'New Shipping Zone'}</span>
              <button type="button" onClick={resetForm} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '1.5rem', lineHeight: 1, color: 'var(--color-text-secondary)', padding: '0.25rem 0.5rem' }}>×</button>
            </div>
            <form onSubmit={handleSubmit} noValidate style={{ padding: '1.5rem' }}>
              <div className="admin-form-grid">
                <div>
                  <label style={labelStyle}>Name <span style={{ color: 'var(--color-error)', marginLeft: '0.2rem' }}>*</span></label>
                  <input style={inputStyle} value={name} maxLength={100} onChange={e => { setName(capInput(e, 'words')); setNameErr('') }} placeholder="India Domestic" />
                  {nameErr && <p style={{ color: 'var(--color-error)', fontSize: '0.75rem', marginTop: '0.25rem', marginBottom: 0 }}>{nameErr}</p>}
                </div>
                <div>
                  <label style={labelStyle}>Rate (₹) <span style={{ color: 'var(--color-error)', marginLeft: '0.2rem' }}>*</span></label>
                  <input style={inputStyle} type="number" min="0" value={rate} onChange={e => { setRate(e.target.value); setRateErr('') }} placeholder="250" />
                  {rateErr && <p style={{ color: 'var(--color-error)', fontSize: '0.75rem', marginTop: '0.25rem', marginBottom: 0 }}>{rateErr}</p>}
                </div>
                <div style={{ gridColumn: '1 / -1' }}>
                  <label style={labelStyle}>Countries (full names, comma separated)</label>
                  <textarea style={{ ...inputStyle, resize: 'vertical' }} rows={2} value={countriesStr} placeholder="India, United Arab Emirates, United Kingdom" onChange={e => setCountriesStr(capInput(e, 'words'))} />
                  {/* Checkout matches the country written on the delivery address, so a
                      code like "IN" never matched an address in "India". */}
                  <p style={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)', margin: '0.25rem 0 0' }}>
                    Write each country the way it appears on addresses (e.g. India, not IN). Capitals don't matter.
                  </p>
                </div>
                <div>
                  <label style={labelStyle}>Free Shipping Threshold (₹)</label>
                  <input style={inputStyle} type="number" min="0" value={freeShippingThreshold} placeholder="Leave blank for none" onChange={e => { setFreeShippingThreshold(e.target.value); setThresholdErr('') }} />
                  {thresholdErr && <p style={{ color: 'var(--color-error)', fontSize: '0.75rem', marginTop: '0.25rem', marginBottom: 0 }}>{thresholdErr}</p>}
                </div>
              </div>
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
        ) : zones.length === 0 ? (
          <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--color-text-secondary)' }}>No shipping zones found.</div>
        ) : (
          <>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr>
                    <th style={thStyle}>Name</th>
                    <th style={thStyle}>Countries</th>
                    <th style={thStyle}>Rate</th>
                    <th style={thStyle}>Free Threshold</th>
                    <th style={thStyle}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {zones.map(z => (
                    <tr key={z.id}>
                      <td style={{ ...tdStyle, fontWeight: 600 }}>{z.name}</td>
                      <td style={{ ...tdStyle, fontSize: '0.875rem', color: 'var(--color-text-secondary)' }}>
                        {z.countries.slice(0, 4).join(', ')}{z.countries.length > 4 ? ` +${z.countries.length - 4}` : ''}
                      </td>
                      <td style={tdStyle}>₹ {z.rate}</td>
                      <td style={{ ...tdStyle, color: 'var(--color-text-secondary)' }}>{z.freeShippingThreshold ? `₹ ${z.freeShippingThreshold}` : 'None'}</td>
                      <td style={tdStyle}>
                        <div style={{ display: 'flex', gap: '0.5rem' }}>
                          <button style={{ ...btnSecondary, padding: '0.375rem 0.75rem', fontSize: '0.8125rem' }} onClick={() => handleEdit(z)}>Edit</button>
                          <button style={btnDanger} onClick={() => handleDelete(z.id)}>Delete</button>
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
