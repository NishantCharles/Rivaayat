import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { adminService } from '@/services/admin.service'
import type { DirectDiscount } from '@/services/admin.service'
import Pagination from '@/components/admin/Pagination'
import ConfirmModal from '@/components/admin/ConfirmModal'
import { getErrorMessage } from '@/lib/error'
import { btnType, labelType } from '@/lib/ui'
import { DiscountConditionsEditor } from '@/components/admin/DiscountConditionsEditor'
import {
  EMPTY_CONDITIONS, draftFromConditions, conditionsDraftError,
  conditionsFromDraft, describeConditions, unknownConditionKeys, type ConditionsDraft,
} from '@/lib/discountConditions'
import ListError from '@/components/admin/ListError'
import { capInput } from '@/lib/capitalize'

const cardStyle: React.CSSProperties = { background: 'white', borderRadius: 'var(--radius-lg)', boxShadow: 'var(--shadow-sm)', overflow: 'hidden', marginBottom: '1.5rem' }
const inputStyle: React.CSSProperties = { width: '100%', padding: '0.625rem 0.75rem', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)', fontSize: '0.9375rem', outline: 'none', fontFamily: 'var(--font-body)', boxSizing: 'border-box', background: 'white' }
const labelStyle: React.CSSProperties = { fontSize: '0.8125rem', fontWeight: 600, color: 'var(--color-text)', marginBottom: '0.375rem', display: 'block', ...labelType }
const hintStyle: React.CSSProperties = { fontSize: '0.75rem', color: 'var(--color-text-secondary)', marginTop: '0.25rem' }
const btnPrimary: React.CSSProperties = { background: 'var(--color-primary)', color: 'white', padding: '0.625rem 1.25rem', borderRadius: 'var(--radius-md)', fontWeight: 600, border: 'none', cursor: 'pointer', fontSize: '0.9375rem', fontFamily: 'var(--font-body)', minHeight: '2.75rem', ...btnType }
const btnSecondary: React.CSSProperties = { background: 'transparent', color: 'var(--color-text)', padding: '0.625rem 1.25rem', borderRadius: 'var(--radius-md)', fontWeight: 600, border: '1px solid var(--color-border)', cursor: 'pointer', fontSize: '0.9375rem', fontFamily: 'var(--font-body)', minHeight: '2.75rem', ...btnType }
const btnSmall: React.CSSProperties = { background: 'transparent', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)', padding: '0.5rem 0.75rem', fontSize: '0.8125rem', cursor: 'pointer', fontFamily: 'var(--font-body)', color: 'var(--color-text)', minHeight: '2.75rem', ...btnType }
const btnDanger: React.CSSProperties = { ...btnSmall, color: 'var(--color-error)', borderColor: 'var(--color-error-border)', ...btnType }
const thStyle: React.CSSProperties = { padding: '0.75rem 1rem', background: 'var(--color-surface-raised)', textAlign: 'left', fontSize: '0.8125rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap' }
const tdStyle: React.CSSProperties = { padding: '0.75rem 1rem', borderBottom: '1px solid var(--color-border)', fontSize: '0.9375rem', verticalAlign: 'middle' }

const overlayStyle: React.CSSProperties = { position: 'fixed', inset: 0, background: 'rgb(26 23 20 / 0.45)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }
const modalStyle: React.CSSProperties = { background: 'white', borderRadius: 'var(--radius-lg)', boxShadow: 'var(--shadow-xl)', width: '100%', maxWidth: '560px', maxHeight: '92vh', overflowY: 'auto', display: 'flex', flexDirection: 'column' }
const modalHeaderStyle: React.CSSProperties = { padding: '1.25rem 1.5rem', borderBottom: '1px solid var(--color-border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', position: 'sticky', top: 0, background: 'white', zIndex: 1 }

const LIMIT = 10

const inr = (n: number) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n)

/**
 * ISO timestamp -> the `YYYY-MM-DDTHH:mm` a datetime-local input wants, in the
 * admin's own timezone. Slicing the ISO string instead would show UTC and shift
 * an Indian admin's date by 5.5 hours.
 */
function toLocalInput(iso: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** Whether a discount is live right now, and why not if it isn't. */
function liveState(d: DirectDiscount): { live: boolean; label: string } {
  if (!d.isActive) return { live: false, label: 'Inactive' }
  const now = Date.now()
  if (d.validFrom && new Date(d.validFrom).getTime() > now) return { live: false, label: 'Scheduled' }
  if (d.validTo && new Date(d.validTo).getTime() < now) return { live: false, label: 'Expired' }
  if (d.usageLimit !== null && d.usedCount >= d.usageLimit) return { live: false, label: 'Limit reached' }
  return { live: true, label: 'Active' }
}

/** `value` arrives as a decimal string from the API. */
function formatValue(d: DirectDiscount) {
  const n = Number(d.value)
  if (Number.isNaN(n)) return d.value
  return d.discountType === 'percentage' ? `${n}%` : inr(n)
}

/**
 * Automatic discounts — the ones that apply without a code, unlike vouchers.
 *
 * `conditions`, the validity window and the usage cap are all enforced at
 * checkout by `OrdersService.priceCart()`. The status column reflects that:
 * a discount can be switched on and still not be live because it is scheduled,
 * expired, or has hit its limit — worth showing, since "Active" alone would be
 * misleading.
 */
export default function AdminDirectDiscountsPage() {
  const qc = useQueryClient()
  const [page, setPage] = useState(1)
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [confirmId, setConfirmId] = useState<string | null>(null)

  const [name, setName] = useState('')
  const [discountType, setDiscountType] = useState<'percentage' | 'fixed'>('percentage')
  const [value, setValue] = useState('')
  const [conditions, setConditions] = useState<ConditionsDraft>(EMPTY_CONDITIONS)
  const [validFrom, setValidFrom] = useState('')
  const [validTo, setValidTo] = useState('')
  const [usageLimit, setUsageLimit] = useState('')
  const [isActive, setIsActive] = useState(true)
  const [formError, setFormError] = useState('')
  const [fieldErr, setFieldErr] = useState<{
    name?: string; value?: string; conditions?: string; validTo?: string; usageLimit?: string
  }>({})

  const { data, isLoading, isError, error: loadError, refetch } = useQuery({
    queryKey: ['admin', 'direct-discounts', page],
    queryFn: () => adminService.directDiscounts.getAll(page, LIMIT),
  })

  const discounts = data?.items ?? []
  const totalPages = data?.totalPages ?? 1

  // Category names for the table's condition summaries (conditions store slugs).
  const { data: categoryPage } = useQuery({
    queryKey: ['admin', 'categories', 'all-for-discounts'],
    queryFn: () => adminService.categories.listAll(),
  })
  const categoryNames = new Map((categoryPage?.items ?? []).map((c) => [c.slug, c.name]))
  const total = data?.total ?? 0

  function openCreate() {
    setEditingId(null)
    setName('')
    setDiscountType('percentage')
    setValue('')
    setConditions(EMPTY_CONDITIONS)
    setValidFrom('')
    setValidTo('')
    setUsageLimit('')
    setIsActive(true)
    setFormError('')
    setFieldErr({})
    setShowForm(true)
  }

  function openEdit(d: DirectDiscount) {
    setEditingId(d.id)
    setName(d.name)
    setDiscountType(d.discountType)
    setValue(String(Number(d.value)))
    setConditions(draftFromConditions(d.conditions))
    setValidFrom(toLocalInput(d.validFrom))
    setValidTo(toLocalInput(d.validTo))
    setUsageLimit(d.usageLimit === null ? '' : String(d.usageLimit))
    setIsActive(d.isActive)
    setFormError('')
    setFieldErr({})
    setShowForm(true)
  }

  const saveMut = useMutation({
    mutationFn: () => {
      const payload: Record<string, unknown> = {
        name: name.trim(),
        discountType,
        // The DTO wants a number, not the string the input gives us
        value: parseFloat(value),
        isActive,
      }
      // null = "always applies"; sent explicitly so removing the last condition
      // on an edit clears them instead of being read as "unchanged".
      payload.conditions = conditionsFromDraft(conditions)

      // Always sent, even as null, so clearing a date on an existing discount
      // actually removes the bound rather than being ignored as "unchanged".
      payload.validFrom = validFrom ? new Date(validFrom).toISOString() : null
      payload.validTo = validTo ? new Date(validTo).toISOString() : null
      payload.usageLimit = usageLimit.trim() ? parseInt(usageLimit, 10) : null

      return editingId
        ? adminService.directDiscounts.update(editingId, payload)
        : adminService.directDiscounts.create(payload)
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'direct-discounts'] })
      setShowForm(false)
    },
    onError: (e: unknown) => setFormError(getErrorMessage(e)),
  })

  const deleteMut = useMutation({
    mutationFn: (id: string) => adminService.directDiscounts.remove(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'direct-discounts'] })
      setConfirmId(null)
    },
  })

  function submit(e: React.FormEvent) {
    e.preventDefault()
    setFormError('')
    const errs: typeof fieldErr = {}

    if (!name.trim()) errs.name = 'Name is required'

    const n = parseFloat(value)
    if (!value.trim() || Number.isNaN(n)) errs.value = 'Enter a number'
    else if (n <= 0) errs.value = 'Must be more than 0'
    else if (discountType === 'percentage' && n > 100) errs.value = 'A percentage cannot exceed 100'

    const condErr = conditionsDraftError(conditions)
    if (condErr) errs.conditions = condErr

    if (validFrom && validTo && new Date(validTo) <= new Date(validFrom)) {
      errs.validTo = 'End must be after the start'
    }
    if (usageLimit.trim()) {
      // Whole digits only — parseInt read "12abc" as 12 and "1.5" as 1.
      const lim = /^\d+$/.test(usageLimit.trim()) ? parseInt(usageLimit, 10) : NaN
      if (Number.isNaN(lim) || lim < 1) errs.usageLimit = 'Must be 1 or more'
      else if (editingId) {
        const current = discounts.find((d) => d.id === editingId)
        if (current && lim < current.usedCount) {
          errs.usageLimit = `Already used ${current.usedCount} times — cannot set a lower limit`
        }
      }
    }

    setFieldErr(errs)
    if (Object.keys(errs).length > 0) return
    saveMut.mutate()
  }

  const target = discounts.find((d) => d.id === confirmId)

  return (
    <div className="admin-page">
      <style>{`
        @media (max-width: 767px) {
          .dd-actions { display: flex; gap: 0.5rem; }
          .dd-actions button { flex: 1; }
        }
      `}</style>

      <div className="admin-page-header">
        <div>
          <h1 style={{ fontFamily: 'var(--font-heading)', fontSize: '1.75rem', fontWeight: 400, color: 'var(--color-text)', margin: 0 }}>Direct Discounts</h1>
          <p style={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)', margin: '0.25rem 0 0', maxWidth: '60ch' }}>
            Discounts that apply on their own at checkout, with no code for the customer to enter —
            unlike Vouchers. When several match a bag, only the one worth the most is applied.
          </p>
        </div>
        <button style={btnPrimary} onClick={openCreate}>+ New Discount</button>
      </div>

      <div style={cardStyle}>
        {isError ? (
          <ListError error={loadError} onRetry={() => void refetch()} />
        ) : isLoading ? (
          <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--color-text-secondary)' }}>Loading discounts...</div>
        ) : discounts.length === 0 ? (
          <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--color-text-secondary)' }}>
            No direct discounts yet.
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  <th style={thStyle}>Name</th>
                  <th style={thStyle}>Discount</th>
                  <th style={thStyle}>Conditions</th>
                  <th style={thStyle}>Runs</th>
                  <th style={thStyle}>Used</th>
                  <th style={thStyle}>Status</th>
                  <th style={thStyle}></th>
                </tr>
              </thead>
              <tbody>
                {discounts.map((d) => (
                  <tr key={d.id}>
                    <td style={{ ...tdStyle, fontWeight: 600 }}>{d.name}</td>
                    <td style={tdStyle}>
                      {formatValue(d)}
                      <span style={{ marginLeft: '0.375rem', fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>
                        {d.discountType === 'percentage' ? 'off' : 'off'}
                      </span>
                    </td>
                    <td style={{ ...tdStyle, fontSize: '0.8125rem', color: 'var(--color-text-secondary)', maxWidth: '18rem' }}>
                      {describeConditions(d.conditions, categoryNames)}
                    </td>
                    <td style={{ ...tdStyle, fontSize: '0.8125rem', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap' }}>
                      {!d.validFrom && !d.validTo
                        ? 'Always'
                        : `${d.validFrom ? new Date(d.validFrom).toLocaleDateString('en-IN') : 'now'} → ${d.validTo ? new Date(d.validTo).toLocaleDateString('en-IN') : 'no end'}`}
                    </td>
                    <td style={{ ...tdStyle, fontSize: '0.8125rem', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap' }}>
                      {d.usedCount}{d.usageLimit !== null ? ` / ${d.usageLimit}` : ''}
                    </td>
                    <td style={tdStyle}>
                      {(() => {
                        const st = liveState(d)
                        return (
                          <span style={{
                            fontSize: '0.75rem',
                            fontWeight: 600,
                            padding: '0.125rem 0.5rem',
                            borderRadius: '999px',
                            background: st.live ? 'var(--color-success-bg)' : 'var(--color-surface-raised)',
                            color: st.live ? 'var(--color-success)' : 'var(--color-text-secondary)',
                          }}>
                            {st.label}
                          </span>
                        )
                      })()}
                    </td>
                    <td style={tdStyle}>
                      <div className="dd-actions" style={{ display: 'flex', gap: '0.5rem' }}>
                        <button style={btnSmall} onClick={() => openEdit(d)}>Edit</button>
                        <button style={btnDanger} onClick={() => setConfirmId(d.id)}>Delete</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Pagination page={page} totalPages={totalPages} total={total} limit={LIMIT} onPageChange={setPage} />

      {showForm && (
        <div style={overlayStyle} onClick={() => setShowForm(false)}>
          <div style={modalStyle} onClick={(e) => e.stopPropagation()}>
            <div style={modalHeaderStyle}>
              <h3 style={{ fontFamily: 'var(--font-heading)', fontSize: '1.25rem', fontWeight: 400, margin: 0 }}>
                {editingId ? 'Edit Discount' : 'New Discount'}
              </h3>
              <button
                onClick={() => setShowForm(false)}
                style={{ background: 'none', border: 'none', fontSize: '1.5rem', cursor: 'pointer', color: 'var(--color-text-secondary)', lineHeight: 1 }}
              >
                &times;
              </button>
            </div>

            <form onSubmit={submit} style={{ padding: '1.5rem' }}>
              {formError && (
                <div style={{ marginBottom: '1rem', padding: '0.75rem', borderRadius: 'var(--radius-md)', background: 'var(--color-error-bg)', color: 'var(--color-error)', fontSize: '0.875rem' }}>
                  {formError}
                </div>
              )}

              <div style={{ marginBottom: '1.25rem' }}>
                <label style={labelStyle}>Name *</label>
                <input
                  style={{ ...inputStyle, borderColor: fieldErr.name ? 'var(--color-error)' : 'var(--color-border)' }}
                  value={name}
                  onChange={(e) => setName(capInput(e, 'words'))}
                  placeholder="e.g. Festive Season 20%"
                  maxLength={100}
                />
                {fieldErr.name && <div style={{ color: 'var(--color-error)', fontSize: '0.8125rem', marginTop: '0.25rem' }}>{fieldErr.name}</div>}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1.25rem' }}>
                <div>
                  <label style={labelStyle}>Type *</label>
                  <select
                    style={inputStyle}
                    value={discountType}
                    onChange={(e) => setDiscountType(e.target.value as 'percentage' | 'fixed')}
                  >
                    <option value="percentage">Percentage (%)</option>
                    <option value="fixed">Fixed amount (₹)</option>
                  </select>
                </div>
                <div>
                  <label style={labelStyle}>Value *</label>
                  <input
                    style={{ ...inputStyle, borderColor: fieldErr.value ? 'var(--color-error)' : 'var(--color-border)' }}
                    value={value}
                    onChange={(e) => setValue(e.target.value)}
                    inputMode="decimal"
                    placeholder={discountType === 'percentage' ? '20' : '500'}
                  />
                  {fieldErr.value && <div style={{ color: 'var(--color-error)', fontSize: '0.8125rem', marginTop: '0.25rem' }}>{fieldErr.value}</div>}
                </div>
              </div>

              <div style={{ marginBottom: '1.25rem' }}>
                <label style={labelStyle}>Conditions</label>
                {editingId && unknownConditionKeys(discounts.find((d) => d.id === editingId)?.conditions).length > 0 && (
                  <div style={{ ...hintStyle, color: 'var(--color-error)', marginBottom: '0.5rem' }}>
                    This discount had a condition the shop does not recognise, so it never applied. Saving replaces it with the conditions below.
                  </div>
                )}
                <DiscountConditionsEditor value={conditions} onChange={setConditions} />
                {fieldErr.conditions && <div style={{ color: 'var(--color-error)', fontSize: '0.8125rem', marginTop: '0.25rem' }}>{fieldErr.conditions}</div>}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1.25rem' }}>
                <div>
                  <label style={labelStyle}>Runs from</label>
                  <input
                    type="datetime-local"
                    style={inputStyle}
                    value={validFrom}
                    onChange={(e) => setValidFrom(e.target.value)}
                  />
                  <div style={hintStyle}>Empty = starts now</div>
                </div>
                <div>
                  <label style={labelStyle}>Runs until</label>
                  <input
                    type="datetime-local"
                    style={{ ...inputStyle, borderColor: fieldErr.validTo ? 'var(--color-error)' : 'var(--color-border)' }}
                    value={validTo}
                    onChange={(e) => setValidTo(e.target.value)}
                  />
                  <div style={hintStyle}>Empty = never expires</div>
                  {fieldErr.validTo && <div style={{ color: 'var(--color-error)', fontSize: '0.8125rem', marginTop: '0.25rem' }}>{fieldErr.validTo}</div>}
                </div>
              </div>

              <div style={{ marginBottom: '1.25rem' }}>
                <label style={labelStyle}>Usage limit</label>
                <input
                  style={{ ...inputStyle, borderColor: fieldErr.usageLimit ? 'var(--color-error)' : 'var(--color-border)' }}
                  value={usageLimit}
                  onChange={(e) => setUsageLimit(e.target.value)}
                  inputMode="numeric"
                  placeholder="Unlimited"
                />
                <div style={hintStyle}>
                  Max orders this may apply to. Empty = unlimited.
                  {editingId && ` Used ${discounts.find((d) => d.id === editingId)?.usedCount ?? 0} times so far.`}
                </div>
                {fieldErr.usageLimit && <div style={{ color: 'var(--color-error)', fontSize: '0.8125rem', marginTop: '0.25rem' }}>{fieldErr.usageLimit}</div>}
              </div>

              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1.5rem', cursor: 'pointer', minHeight: '2.75rem' }}>
                <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
                <span style={{ fontSize: '0.9375rem' }}>Active</span>
              </label>

              <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
                <button type="button" style={btnSecondary} onClick={() => setShowForm(false)}>Cancel</button>
                <button type="submit" style={{ ...btnPrimary, opacity: saveMut.isPending ? 0.6 : 1 }} disabled={saveMut.isPending}>
                  {saveMut.isPending ? 'Saving...' : editingId ? 'Save Changes' : 'Create Discount'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={confirmId !== null}
        title="Delete discount?"
        message={target ? `"${target.name}" will be removed. This cannot be undone.` : 'This discount will be removed.'}
        confirmLabel="Delete"
        onCancel={() => { setConfirmId(null); deleteMut.reset() }}
        onConfirm={() => confirmId && deleteMut.mutate(confirmId)}
        isPending={deleteMut.isPending}
        error={deleteMut.isError ? getErrorMessage(deleteMut.error) : undefined}
      />
    </div>
  )
}
