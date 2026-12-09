import { useState, useRef, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { adminService } from '@/services/admin.service'
import type { StaffAccount } from '@/services/admin.service'
import { useAuthStore } from '@/store/auth.store'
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
const modalStyle: React.CSSProperties = { background: 'white', borderRadius: 'var(--radius-lg)', boxShadow: 'var(--shadow-xl)', width: '100%', maxWidth: '560px', maxHeight: '90vh', overflowY: 'auto', display: 'flex', flexDirection: 'column' }
const modalHeaderStyle: React.CSSProperties = { padding: '1.25rem 1.5rem', borderBottom: '1px solid var(--color-border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', position: 'sticky', top: 0, background: 'white', zIndex: 1 }

const LIMIT = 10

// The API's CreateStaffMemberDto rules (same as registration), so a mistake
// shows next to its field before the round trip; the server stays the final word.
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const PHONE_RE = /^(\+91|91)?[6-9]\d{9}$/
const PASSWORD_RE = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])/
const cleanPhone = (v: string) => v.replace(/[\s\-()]/g, '')

type MemberForm = { name: string; email: string; phone: string; password: string }
type MemberErrors = Partial<Record<keyof MemberForm, string>>
const EMPTY_MEMBER: MemberForm = { name: '', email: '', phone: '', password: '' }

function memberErrors(f: MemberForm): MemberErrors {
  const e: MemberErrors = {}
  const name = f.name.trim()
  if (!name) e.name = 'This field is required.'
  else if (name.length < 2) e.name = 'Name must be at least 2 characters.'
  else if (name.length > 50) e.name = 'Name must be 50 characters or fewer.'
  const email = f.email.trim()
  if (!email) e.email = 'This field is required.'
  else if (!EMAIL_RE.test(email) || email.length > 191) e.email = 'Enter a valid email address.'
  if (f.phone.trim() && !PHONE_RE.test(cleanPhone(f.phone))) e.phone = 'Enter a valid Indian mobile number.'
  if (!f.password) e.password = 'This field is required.'
  else if (f.password.length < 8 || f.password.length > 64) e.password = 'Password must be 8 to 64 characters.'
  else if (!PASSWORD_RE.test(f.password)) e.password = 'Use an uppercase and a lowercase letter, a number and a special character (@$!%*?&).'
  return e
}

const errStyle: React.CSSProperties = { color: 'var(--color-error)', fontSize: '0.75rem', marginTop: '0.25rem', marginBottom: 0 }
const tabStyle = (active: boolean): React.CSSProperties => ({
  ...btnSecondary,
  padding: '0.5rem 1rem',
  fontSize: '0.8125rem',
  background: active ? 'var(--color-primary)' : 'transparent',
  color: active ? 'white' : 'var(--color-text)',
  borderColor: active ? 'var(--color-primary)' : 'var(--color-border)',
})

export default function AdminStaffPage() {
  const user = useAuthStore(s => s.user)
  const qc = useQueryClient()
  const [page, setPage] = useState(1)
  const [confirmUserId, setConfirmUserId] = useState<string | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [userId, setUserId] = useState('')
  const [userSearch, setUserSearch] = useState('')
  const [userDisplayName, setUserDisplayName] = useState('')
  const [showDropdown, setShowDropdown] = useState(false)
  const [roleId, setRoleId] = useState('')
  const [userIdErr, setUserIdErr] = useState('')
  const [roleIdErr, setRoleIdErr] = useState('')
  const [formError, setFormError] = useState('')
  // Set when the form was opened from a row's "Change role": the person is
  // fixed and only the role changes (the API's assign updates an existing account).
  const [editing, setEditing] = useState(false)
  // "Add Staff" creates a new person by default; "Existing user" promotes
  // someone who already has an account (the API's assign).
  const [mode, setMode] = useState<'new' | 'existing'>('new')
  const [member, setMember] = useState<MemberForm>(EMPTY_MEMBER)
  const [memberErrs, setMemberErrs] = useState<MemberErrors>({})
  const [memberSubmitted, setMemberSubmitted] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const searchRef = useRef<HTMLDivElement>(null)

  const { data, isLoading, isError, error: loadError, refetch } = useQuery({
    queryKey: ['admin', 'staff', 'accounts', page],
    queryFn: () => adminService.staff.getAccounts(page, LIMIT),
    enabled: user?.role === 'admin',
  })

  const staff = data?.items ?? []
  const totalPages = data?.totalPages ?? 1
  const total = data?.total ?? 0
  // The pager is hidden while the list is empty, so the clamp is called here.
  usePageClamp(page, totalPages, total, setPage)

  const { data: roles = [], isError: rolesError, isLoading: rolesLoading, refetch: refetchRoles } = useQuery({
    queryKey: ['admin', 'staff', 'roles'],
    queryFn: () => adminService.staff.getRoles(),
    enabled: user?.role === 'admin',
  })

  const { data: userResults = [] } = useQuery({
    queryKey: ['admin', 'users', 'search', userSearch],
    queryFn: () => adminService.users.search(userSearch),
    enabled: userSearch.trim().length >= 2,
    staleTime: 1000 * 30,
  })

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setShowDropdown(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  function resetForm() {
    setShowForm(false)
    setUserId('')
    setUserSearch('')
    setUserDisplayName('')
    setShowDropdown(false)
    setRoleId('')
    setUserIdErr('')
    setRoleIdErr('')
    setFormError('')
    setEditing(false)
    setMode('new')
    setMember(EMPTY_MEMBER)
    setMemberErrs({})
    setMemberSubmitted(false)
    setShowPassword(false)
  }

  function switchMode(next: 'new' | 'existing') {
    setMode(next)
    setFormError('')
    setUserIdErr('')
    setRoleIdErr('')
    setMemberErrs({})
    setMemberSubmitted(false)
  }

  function setMemberField(field: keyof MemberForm, value: string) {
    const next = { ...member, [field]: value }
    setMember(next)
    // After a failed submit, re-check as they type so a fixed field clears.
    if (memberSubmitted) setMemberErrs(memberErrors(next))
  }

  function openChangeRole(account: StaffAccount) {
    resetForm()
    setEditing(true)
    setMode('existing')
    setUserId(account.userId)
    setUserDisplayName(account.user ? `${account.user.name} (${account.user.email})` : account.userId)
    setRoleId(account.roleId)
    setShowForm(true)
  }

  function onSaved() {
    qc.invalidateQueries({ queryKey: ['admin', 'staff'] })
    // Granting access changes the person's role in the customers list too.
    qc.invalidateQueries({ queryKey: ['admin', 'customers'] })
    resetForm()
  }

  const assignMut = useMutation({
    mutationFn: (uid: string) => adminService.staff.assign({ userId: uid, roleId }),
    onSuccess: onSaved,
    onError: (err: unknown) => setFormError(getErrorMessage(err)),
  })

  const createMut = useMutation({
    mutationFn: () => adminService.staff.createMember({
      name: member.name.trim(),
      email: member.email.trim().toLowerCase(),
      password: member.password,
      phone: cleanPhone(member.phone) || undefined,
      roleId,
    }),
    onSuccess: () => {
      // A new account exists now; the user search must not answer from cache.
      qc.invalidateQueries({ queryKey: ['admin', 'users'] })
      onSaved()
    },
    onError: (err: unknown) => setFormError(getErrorMessage(err)),
  })
  const saving = assignMut.isPending || createMut.isPending

  const revokeMut = useMutation({
    mutationFn: (uid: string) => adminService.staff.revoke(uid),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'staff'] })
      qc.invalidateQueries({ queryKey: ['admin', 'customers'] })
      setConfirmUserId(null)
    },
  })

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setFormError('')
    let hasErr = false
    if (!roleId.trim()) { setRoleIdErr('This field is required.'); hasErr = true } else setRoleIdErr('')

    if (mode === 'new' && !editing) {
      const errs = memberErrors(member)
      setMemberErrs(errs)
      setMemberSubmitted(true)
      if (hasErr || Object.keys(errs).length > 0) return
      createMut.mutate()
      return
    }

    // The user is picked from the search results. Typed text alone is not a
    // selection, so say what is actually wrong instead of "required" under a
    // box that visibly holds a value.
    let uid = userId
    const typed = userSearch.trim()
    if (!uid && typed) {
      // A full email matching exactly one account counts as choosing it.
      const exact = userResults.filter(u => u.email.toLowerCase() === typed.toLowerCase())
      if (exact.length === 1) uid = exact[0].id
    }
    if (!uid) {
      setUserIdErr(!typed
        ? 'This field is required.'
        : typed.length >= 2 && userResults.length === 0
          ? 'No account matches this name or email. Use "New staff member" to create one.'
          : 'Select the user from the list.')
      hasErr = true
    } else setUserIdErr('')
    if (hasErr) return
    assignMut.mutate(uid)
  }

  useEffect(() => {
    if (!showForm) return
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') resetForm() }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [showForm])

  if (user?.role !== 'admin') {
    return <div style={{ textAlign: 'center', padding: '4rem', color: 'var(--color-text-secondary)' }}>Access denied. Admin only.</div>
  }

  return (
    <div className="admin-page">
      <div className="admin-page-header">
        <div>
          <h1 style={{ fontFamily: 'var(--font-heading)', fontSize: '1.75rem', fontWeight: 400, color: 'var(--color-text)', margin: 0 }}>Staff Accounts</h1>
          <p style={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)', margin: '0.25rem 0 0' }}>
            Step 3 of 3 — add a new staff member, or give an existing user a role (that promotes their account to staff).
          </p>
        </div>
        <button style={btnPrimary} onClick={() => { resetForm(); setShowForm(true) }}>Add Staff</button>
      </div>

      <ConfirmModal
        isOpen={!!confirmUserId}
        title="Revoke Staff Access"
        message="Are you sure you want to revoke this staff member's access? They are signed out and can no longer open the admin panel; their account stays as a customer account."
        confirmLabel="Revoke"
        isPending={revokeMut.isPending}
        error={revokeMut.isError ? getErrorMessage(revokeMut.error) : undefined}
        onConfirm={() => revokeMut.mutate(confirmUserId!)}
        onCancel={() => { setConfirmUserId(null); revokeMut.reset() }}/>

      {showForm && (
        <div style={overlayStyle} onClick={resetForm}>
          <div style={modalStyle} onClick={e => e.stopPropagation()}>
            <div style={modalHeaderStyle}>
              <span style={{ fontWeight: 700, fontSize: '1rem', color: 'var(--color-text)' }}>{editing ? 'Change Staff Role' : mode === 'new' ? 'Add Staff Member' : 'Assign Staff Role'}</span>
              <button type="button" onClick={resetForm} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '1.5rem', lineHeight: 1, color: 'var(--color-text-secondary)', padding: '0.25rem 0.5rem' }}>×</button>
            </div>
            <form onSubmit={handleSubmit} noValidate style={{ padding: '1.5rem' }}>
              {!editing && (
                <div role="tablist" aria-label="Who is joining" style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.25rem', flexWrap: 'wrap' }}>
                  <button type="button" role="tab" aria-selected={mode === 'new'} style={tabStyle(mode === 'new')} onClick={() => switchMode('new')}>New staff member</button>
                  <button type="button" role="tab" aria-selected={mode === 'existing'} style={tabStyle(mode === 'existing')} onClick={() => switchMode('existing')}>Existing user</button>
                </div>
              )}
              <div className="admin-form-grid">
                {mode === 'new' && !editing && (
                  <>
                    <div>
                      <label htmlFor="staff-name" style={labelStyle}>Full name<span style={{ color: 'var(--color-error)', marginLeft: '0.2rem' }}>*</span></label>
                      <input id="staff-name" style={inputStyle} value={member.name} maxLength={50} autoComplete="off"
                             onChange={e => setMemberField('name', capInput(e, 'words'))} aria-invalid={!!memberErrs.name} />
                      {memberErrs.name && <p style={errStyle}>{memberErrs.name}</p>}
                    </div>
                    <div>
                      <label htmlFor="staff-email" style={labelStyle}>Email<span style={{ color: 'var(--color-error)', marginLeft: '0.2rem' }}>*</span></label>
                      <input id="staff-email" type="email" style={inputStyle} value={member.email} maxLength={191} autoComplete="off"
                             onChange={e => setMemberField('email', e.target.value)} aria-invalid={!!memberErrs.email} />
                      {memberErrs.email && <p style={errStyle}>{memberErrs.email}</p>}
                    </div>
                    <div>
                      <label htmlFor="staff-phone" style={labelStyle}>Phone (optional)</label>
                      <input id="staff-phone" type="tel" style={inputStyle} value={member.phone} maxLength={20} autoComplete="off" placeholder="9876543210"
                             onChange={e => setMemberField('phone', e.target.value)} aria-invalid={!!memberErrs.phone} />
                      {memberErrs.phone && <p style={errStyle}>{memberErrs.phone}</p>}
                    </div>
                    <div>
                      <label htmlFor="staff-password" style={labelStyle}>Password<span style={{ color: 'var(--color-error)', marginLeft: '0.2rem' }}>*</span></label>
                      <div style={{ position: 'relative' }}>
                        <input id="staff-password" type={showPassword ? 'text' : 'password'} style={{ ...inputStyle, paddingRight: '4rem' }} value={member.password}
                               maxLength={64} autoComplete="new-password"
                               onChange={e => setMemberField('password', e.target.value)} aria-invalid={!!memberErrs.password} />
                        <button type="button" onClick={() => setShowPassword(v => !v)} aria-label={showPassword ? 'Hide password' : 'Show password'}
                                style={{ position: 'absolute', right: '0.5rem', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-text-secondary)', fontSize: '0.75rem', fontFamily: 'var(--font-body)', ...btnType }}>
                          {showPassword ? 'Hide' : 'Show'}
                        </button>
                      </div>
                      {memberErrs.password
                        ? <p style={errStyle}>{memberErrs.password}</p>
                        : <p style={{ ...errStyle, color: 'var(--color-text-secondary)' }}>They sign in to the admin panel with this email and password.</p>}
                    </div>
                  </>
                )}
                {mode === 'existing' && (
                <div ref={searchRef} style={{ position: 'relative' }}>
                  <label style={labelStyle}>User<span style={{ color: 'var(--color-error)', marginLeft: '0.2rem' }}>*</span></label>
                  {userId ? (
                    <div style={{ ...inputStyle, display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'var(--color-success-bg)' }}>
                      <span style={{ fontSize: '0.875rem', color: 'var(--color-text)' }}>{userDisplayName}</span>
                      {!editing && <button type="button" onClick={() => { setUserId(''); setUserSearch(''); setUserDisplayName(''); setUserIdErr('') }} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-text-muted)', fontSize: '1rem', padding: '0 0.25rem' }} aria-label="Choose a different user">×</button>}
                    </div>
                  ) : (
                    <>
                      <input
                        style={inputStyle}
                        value={userSearch}
                        placeholder="Search by name or email…"
                        onChange={e => { setUserSearch(e.target.value); setShowDropdown(true); setUserIdErr('') }}
                        onFocus={() => { if (userSearch.length >= 2) setShowDropdown(true) }}
                        autoComplete="off"
                      />
                      {showDropdown && userSearch.trim().length >= 2 && (
                        <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 50, background: 'white', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)', boxShadow: 'var(--shadow-md)', maxHeight: '200px', overflowY: 'auto' }}>
                          {userResults.length === 0 ? (
                            <div style={{ padding: '0.75rem 1rem', fontSize: '0.875rem', color: 'var(--color-text-muted)' }}>No users found</div>
                          ) : (
                            userResults.map((u) => (
                              <button
                                key={u.id}
                                type="button"
                                onClick={() => { setUserId(u.id); setUserDisplayName(`${u.name} (${u.email})`); setShowDropdown(false); setUserSearch('') }}
                                style={{ display: 'block', width: '100%', textAlign: 'left', padding: '0.625rem 1rem', background: 'none', border: 'none', cursor: 'pointer', borderBottom: '1px solid var(--color-border)', fontSize: '0.875rem' }}
                                onMouseEnter={e => (e.currentTarget.style.background = 'var(--color-surface-raised)')}
                                onMouseLeave={e => (e.currentTarget.style.background = 'none')}
                              >
                                <div style={{ fontWeight: 600, color: 'var(--color-text)' }}>{u.name}</div>
                                <div style={{ color: 'var(--color-text-secondary)', fontSize: '0.8125rem' }}>{u.email}</div>
                              </button>
                            ))
                          )}
                        </div>
                      )}
                    </>
                  )}
                  {userIdErr && <p style={errStyle}>{userIdErr}</p>}
                </div>
                )}
                <div>
                  <label style={labelStyle}>Role<span style={{ color: 'var(--color-error)', marginLeft: '0.2rem' }}>*</span></label>
                  {rolesError ? (
                    <p style={{ color: 'var(--color-error)', fontSize: '0.875rem', margin: 0 }}>
                      Roles did not load.{' '}
                      <button type="button" onClick={() => void refetchRoles()} style={{ background: 'none', border: 'none', padding: 0, color: 'var(--color-primary)', fontWeight: 600, cursor: 'pointer', textDecoration: 'underline', fontFamily: 'var(--font-body)' }}>Try again</button>
                    </p>
                  ) : rolesLoading ? (
                    <p style={{ color: 'var(--color-text-secondary)', fontSize: '0.875rem', margin: 0 }}>Loading roles...</p>
                  ) : roles.length > 0 ? (
                    <select style={inputStyle} value={roleId} onChange={e => { setRoleId(e.target.value); setRoleIdErr('') }}>
                      <option value="">Select a role</option>
                      {roles.map((r: StaffAccount['role']) => (
                        <option key={r.id} value={r.id}>{r.name}</option>
                      ))}
                    </select>
                  ) : (
                    // No roles yet: a free-text UUID box here only invited typos.
                    <p style={{ color: 'var(--color-text-secondary)', fontSize: '0.875rem', margin: 0 }}>
                      No roles exist yet. Create one on the <strong>Roles</strong> page first.
                    </p>
                  )}
                  {roleIdErr && <p style={{ color: 'var(--color-error)', fontSize: '0.75rem', marginTop: '0.25rem', marginBottom: 0 }}>{roleIdErr}</p>}
                </div>
              </div>
              {formError && (
                <p style={{ color: 'var(--color-error)', fontSize: '0.875rem', marginTop: '1rem', marginBottom: 0, padding: '0.625rem 0.75rem', background: 'var(--color-error-bg)', borderRadius: 'var(--radius-md)' }}>
                  {formError}
                </p>
              )}
              <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1.25rem' }}>
                <button type="submit" style={btnPrimary} disabled={saving}>{saving ? 'Saving...' : editing ? 'Save' : mode === 'new' ? 'Create staff member' : 'Assign'}</button>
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
        ) : staff.length === 0 ? (
          <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--color-text-secondary)' }}>No staff accounts found.</div>
        ) : (
          <>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr>
                    <th style={thStyle}>Name</th>
                    <th style={thStyle}>Email</th>
                    <th style={thStyle}>Role</th>
                    <th style={thStyle}>Permissions</th>
                    <th style={thStyle}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {staff.map(s => {
                    const perms = s.role?.permissions ?? []
                    return (
                      <tr key={s.id}>
                        <td style={{ ...tdStyle, fontWeight: 600 }}>{s.user?.name ?? '—'}</td>
                        <td style={{ ...tdStyle, color: 'var(--color-text-secondary)' }}>{s.user?.email ?? '—'}</td>
                        <td style={tdStyle}>{s.role?.name ?? '—'}</td>
                        <td style={{ ...tdStyle, fontSize: '0.875rem', color: 'var(--color-text-secondary)' }}>
                          {/* perms are Permission rows now, not keys — joining them
                              directly would print [object Object]. */}
                          {perms.slice(0, 3).map(p => p.label).join(', ')}
                          {perms.length > 3 ? ` +${perms.length - 3} more` : ''}
                          {perms.length === 0 ? '—' : ''}
                        </td>
                        <td style={{ ...tdStyle, whiteSpace: 'nowrap' }}>
                          <button
                            style={{ ...btnSecondary, padding: '0.375rem 0.75rem', fontSize: '0.8125rem', marginRight: '0.5rem' }}
                            onClick={() => openChangeRole(s)}
                          >
                            Change role
                          </button>
                          <button
                            style={btnDanger}
                            disabled={revokeMut.isPending}
                            onClick={() => setConfirmUserId(s.userId)}
                          >
                            Revoke
                          </button>
                        </td>
                      </tr>
                    )
                  })}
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
