import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { adminService } from '@/services/admin.service'
import type { StaffRole } from '@/services/admin.service'
import ConfirmModal from '@/components/admin/ConfirmModal'
import Pagination from '@/components/admin/Pagination'
import { groupPermissions } from '@/lib/permissionGroups'
import { getErrorMessage } from '@/lib/error'
import { btnType, labelType } from '@/lib/ui'
import ListError from '@/components/admin/ListError'
import { capInput } from '@/lib/capitalize'

const cardStyle: React.CSSProperties = { background: 'white', borderRadius: 'var(--radius-lg)', boxShadow: 'var(--shadow-sm)', overflow: 'hidden', marginBottom: '1.5rem' }
const inputStyle: React.CSSProperties = { width: '100%', padding: '0.625rem 0.75rem', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)', fontSize: '0.9375rem', outline: 'none', fontFamily: 'var(--font-body)', boxSizing: 'border-box', background: 'white' }
const labelStyle: React.CSSProperties = { fontSize: '0.8125rem', fontWeight: 600, color: 'var(--color-text)', marginBottom: '0.375rem', display: 'block', ...labelType }
const btnPrimary: React.CSSProperties = { background: 'var(--color-primary)', color: 'white', padding: '0.625rem 1.25rem', borderRadius: 'var(--radius-md)', fontWeight: 600, border: 'none', cursor: 'pointer', fontSize: '0.9375rem', fontFamily: 'var(--font-body)', minHeight: '2.75rem', ...btnType }
const btnSecondary: React.CSSProperties = { background: 'transparent', color: 'var(--color-text)', padding: '0.625rem 1.25rem', borderRadius: 'var(--radius-md)', fontWeight: 600, border: '1px solid var(--color-border)', cursor: 'pointer', fontSize: '0.9375rem', fontFamily: 'var(--font-body)', minHeight: '2.75rem', ...btnType }
const btnSmall: React.CSSProperties = { background: 'transparent', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)', padding: '0.5rem 0.75rem', fontSize: '0.8125rem', cursor: 'pointer', fontFamily: 'var(--font-body)', color: 'var(--color-text)', minHeight: '2.75rem', ...btnType }
const btnDanger: React.CSSProperties = { ...btnSmall, color: 'var(--color-error)', borderColor: 'var(--color-error-border)', ...btnType }

const overlayStyle: React.CSSProperties = { position: 'fixed', inset: 0, background: 'rgb(26 23 20 / 0.45)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }
const modalStyle: React.CSSProperties = { background: 'white', borderRadius: 'var(--radius-lg)', boxShadow: 'var(--shadow-xl)', width: '100%', maxWidth: '620px', maxHeight: '92vh', overflowY: 'auto', display: 'flex', flexDirection: 'column' }
const modalHeaderStyle: React.CSSProperties = { padding: '1.25rem 1.5rem', borderBottom: '1px solid var(--color-border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', position: 'sticky', top: 0, background: 'white', zIndex: 1 }

const LIMIT = 10

/**
 * Create, edit and delete staff roles.
 *
 * Second of the three staff screens: Permissions defines what exists, this
 * bundles them into a named role, Staff Accounts hands a role to a user.
 *
 * The checkboxes come from the `permissions` table via
 * GET /admin/staff/permissions, so a permission added on the Permissions page
 * shows up here immediately. PermissionsGuard enforces the saved set.
 *
 * Paging is done in the browser: the endpoint returns every role because the
 * role editor and the Staff Accounts dropdown both need the full list, and a
 * shop has a handful of roles, not thousands.
 */
export default function AdminRolesPage() {
  const qc = useQueryClient()
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [formError, setFormError] = useState('')
  const [nameErr, setNameErr] = useState('')
  const [confirmId, setConfirmId] = useState<string | null>(null)
  const [page, setPage] = useState(1)

  const { data: roles = [], isLoading, isError, error: loadError, refetch } = useQuery({
    queryKey: ['admin', 'staff', 'roles'],
    queryFn: () => adminService.staff.getRoles(),
  })

  const { data: permissions = [], isError: permsError, refetch: refetchPerms } = useQuery({
    queryKey: ['admin', 'staff', 'permissions'],
    queryFn: () => adminService.staff.getPermissions(),
  })

  const totalPages = Math.max(1, Math.ceil(roles.length / LIMIT))
  const safePage = Math.min(page, totalPages)
  const visibleRoles = roles.slice((safePage - 1) * LIMIT, safePage * LIMIT)

  const grouped = groupPermissions(permissions)
  const knownKeys = new Set(permissions.map((p) => p.key))
  const loaded = permissions.length > 0

  // A permission deleted while this form was open would still sit in `selected`
  // with no checkbox to untick it, and the API would reject the save. Drop them.
  const orphaned = loaded ? [...selected].filter((k) => !knownKeys.has(k)) : []

  function openCreate() {
    setEditingId(null)
    setName('')
    setSelected(new Set())
    setFormError('')
    setNameErr('')
    setShowForm(true)
  }

  function openEdit(role: StaffRole) {
    setEditingId(role.id)
    setName(role.name)
    setSelected(new Set(role.permissions.map((p) => p.key)))
    setFormError('')
    setNameErr('')
    setShowForm(true)
  }

  function toggle(key: string) {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  function toggleGroup(keys: string[], allOn: boolean) {
    setSelected((prev) => {
      const next = new Set(prev)
      keys.forEach((k) => (allOn ? next.delete(k) : next.add(k)))
      return next
    })
  }

  const saveMut = useMutation({
    mutationFn: () => {
      const chosen = loaded ? [...selected].filter((k) => knownKeys.has(k)) : [...selected]
      const payload = { name: name.trim(), permissions: chosen }
      return editingId
        ? adminService.staff.updateRole(editingId, payload)
        : adminService.staff.createRole(payload)
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'staff', 'roles'] })
      qc.invalidateQueries({ queryKey: ['admin', 'staff', 'accounts'] })
      setShowForm(false)
    },
    onError: (e: unknown) => setFormError(getErrorMessage(e)),
  })

  const deleteMut = useMutation({
    mutationFn: (id: string) => adminService.staff.deleteRole(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'staff', 'roles'] })
      setConfirmId(null)
    },
  })

  function submit(e: React.FormEvent) {
    e.preventDefault()
    setFormError('')
    setNameErr('')
    if (!name.trim()) {
      setNameErr('Role name is required')
      return
    }
    saveMut.mutate()
  }

  return (
    <div className="admin-page">
      <style>{`
        @media (max-width: 767px) {
          .role-row { flex-direction: column; align-items: flex-start !important; }
          .role-actions { width: 100%; }
          .role-actions button { flex: 1; }
          .perm-grid { grid-template-columns: 1fr !important; }
        }
      `}</style>

      <div className="admin-page-header">
        <div>
          <h1 style={{ fontFamily: 'var(--font-heading)', fontSize: '1.75rem', fontWeight: 400, color: 'var(--color-text)', margin: 0 }}>Roles</h1>
          <p style={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)', margin: '0.25rem 0 0' }}>
            Step 2 of 3 — bundle permissions into a role, then assign it on Staff Accounts.
            Admins always have full access.
          </p>
        </div>
        <button style={btnPrimary} onClick={openCreate}>+ New Role</button>
      </div>

      <div style={cardStyle}>
        {isError ? (
          <ListError error={loadError} onRetry={() => void refetch()} />
        ) : isLoading ? (
          <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--color-text-secondary)' }}>Loading roles...</div>
        ) : roles.length === 0 ? (
          <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--color-text-secondary)' }}>
            No roles yet. Create one before assigning staff.
          </div>
        ) : (
          visibleRoles.map((role, i) => (
            <div
              key={role.id}
              className="role-row"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '1rem',
                padding: '1rem',
                borderTop: i === 0 ? 'none' : '1px solid var(--color-border)',
              }}
            >
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 600, fontSize: '0.9375rem' }}>{role.name}</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.375rem', marginTop: '0.5rem' }}>
                  {role.permissions.length === 0 ? (
                    <span style={{ fontSize: '0.8125rem', color: 'var(--color-warning)' }}>No permissions — this role can do nothing</span>
                  ) : (
                    role.permissions.map((p) => (
                      <span
                        key={p.id}
                        title={p.key}
                        style={{
                          fontSize: '0.75rem',
                          padding: '0.125rem 0.5rem',
                          borderRadius: '999px',
                          background: 'var(--color-surface-raised)',
                          color: 'var(--color-text-secondary)',
                          border: '1px solid var(--color-border)',
                        }}
                      >
                        {p.label}
                      </span>
                    ))
                  )}
                </div>
              </div>
              <div className="role-actions" style={{ display: 'flex', gap: '0.5rem', flexShrink: 0 }}>
                <button style={btnSmall} onClick={() => openEdit(role)}>Edit</button>
                <button style={btnDanger} onClick={() => setConfirmId(role.id)}>Delete</button>
              </div>
            </div>
          ))
        )}
      </div>

      <Pagination
        page={safePage}
        totalPages={totalPages}
        total={roles.length}
        limit={LIMIT}
        onPageChange={setPage}
      />

      {showForm && (
        <div style={overlayStyle} onClick={() => setShowForm(false)}>
          <div style={modalStyle} onClick={(e) => e.stopPropagation()}>
            <div style={modalHeaderStyle}>
              <div>
                <h3 style={{ fontFamily: 'var(--font-heading)', fontSize: '1.25rem', fontWeight: 400, margin: 0 }}>
                  {editingId ? 'Edit Role' : 'New Role'}
                </h3>
                <p style={{ fontSize: '0.8125rem', color: 'var(--color-text-secondary)', margin: '0.25rem 0 0' }}>
                  Tick only what this role needs
                </p>
              </div>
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

              {orphaned.length > 0 && (
                <div style={{ marginBottom: '1rem', padding: '0.75rem', borderRadius: 'var(--radius-md)', background: 'var(--color-warning-bg)', color: 'var(--color-warning)', fontSize: '0.875rem' }}>
                  {orphaned.length} permission{orphaned.length > 1 ? 's' : ''} on this role no longer{' '}
                  {orphaned.length > 1 ? 'exist' : 'exists'} ({orphaned.join(', ')}). Saving will drop{' '}
                  {orphaned.length > 1 ? 'them' : 'it'}.
                </div>
              )}

              <div style={{ marginBottom: '1.5rem' }}>
                <label style={labelStyle}>Role name *</label>
                <input
                  style={{ ...inputStyle, borderColor: nameErr ? 'var(--color-error)' : 'var(--color-border)' }}
                  value={name}
                  onChange={(e) => {
                    setName(capInput(e, 'words'))
                    setNameErr('')
                  }}
                  placeholder="e.g. Order Manager"
                  maxLength={100}
                />
                {nameErr && <div style={{ color: 'var(--color-error)', fontSize: '0.8125rem', marginTop: '0.25rem' }}>{nameErr}</div>}
              </div>

              {permsError && (
                // Without the catalogue there are no checkboxes, which looked
                // like "this role can do nothing". Saving still keeps the
                // role's current permissions (see saveMut).
                <div role="alert" style={{ marginBottom: '1.25rem', padding: '0.75rem 1rem', borderRadius: 'var(--radius-md)', background: 'var(--color-error-bg)', color: 'var(--color-error)', fontSize: '0.875rem' }}>
                  The permission list did not load, so it cannot be edited right now.{' '}
                  <button type="button" onClick={() => void refetchPerms()} style={{ background: 'none', border: 'none', padding: 0, color: 'inherit', fontWeight: 600, cursor: 'pointer', textDecoration: 'underline', fontFamily: 'var(--font-body)' }}>
                    Try again
                  </button>
                </div>
              )}

              {grouped.map((group) => {
                const keys = group.permissions.map((p) => p.key)
                const allOn = keys.every((k) => selected.has(k))
                return (
                  <div key={group.group} style={{ marginBottom: '1.25rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                      <span style={{ ...labelStyle, marginBottom: 0 }}>{group.group}</span>
                      <button
                        type="button"
                        style={{ ...btnSmall, minHeight: 'auto', padding: '0.25rem 0.5rem' }}
                        onClick={() => toggleGroup(keys, allOn)}
                      >
                        {allOn ? 'Clear' : 'Select all'}
                      </button>
                    </div>
                    <div className="perm-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
                      {group.permissions.map((p) => (
                        <label
                          key={p.id}
                          title={p.key}
                          style={{
                            display: 'flex',
                            alignItems: 'flex-start',
                            gap: '0.5rem',
                            padding: '0.5rem 0.625rem',
                            border: '1px solid var(--color-border)',
                            borderRadius: 'var(--radius-md)',
                            cursor: 'pointer',
                            fontSize: '0.875rem',
                            background: selected.has(p.key) ? 'var(--color-surface-raised)' : 'white',
                            minHeight: '2.75rem',
                          }}
                        >
                          <input type="checkbox" checked={selected.has(p.key)} onChange={() => toggle(p.key)} style={{ marginTop: '0.2rem' }} />
                          <span>
                            {p.label}
                            {!p.isSystem && (
                              <span style={{ display: 'block', fontSize: '0.6875rem', color: 'var(--color-warning)' }}>not wired to the app yet</span>
                            )}
                          </span>
                        </label>
                      ))}
                    </div>
                  </div>
                )
              })}

              <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end', marginTop: '1.5rem' }}>
                <button type="button" style={btnSecondary} onClick={() => setShowForm(false)}>Cancel</button>
                <button type="submit" style={{ ...btnPrimary, opacity: saveMut.isPending ? 0.6 : 1 }} disabled={saveMut.isPending}>
                  {saveMut.isPending ? 'Saving...' : editingId ? 'Save Changes' : 'Create Role'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={confirmId !== null}
        title="Delete role?"
        message="The role is deleted for good. A role still assigned to staff cannot be deleted — move them to another role first."
        confirmLabel="Delete"
        onCancel={() => { setConfirmId(null); deleteMut.reset() }}
        onConfirm={() => confirmId && deleteMut.mutate(confirmId)}
        isPending={deleteMut.isPending}
        error={deleteMut.isError ? getErrorMessage(deleteMut.error) : undefined}
      />
    </div>
  )
}
