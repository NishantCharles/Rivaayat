import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { adminService } from '@/services/admin.service'
import type { Permission } from '@/services/admin.service'
import ConfirmModal from '@/components/admin/ConfirmModal'
import Pagination from '@/components/admin/Pagination'
import { getErrorMessage } from '@/lib/error'
import { groupPermissions } from '@/lib/permissionGroups'
import { btnType, labelType } from '@/lib/ui'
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

const overlayStyle: React.CSSProperties = { position: 'fixed', inset: 0, background: 'rgb(26 23 20 / 0.45)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }
const modalStyle: React.CSSProperties = { background: 'white', borderRadius: 'var(--radius-lg)', boxShadow: 'var(--shadow-xl)', width: '100%', maxWidth: '520px', maxHeight: '92vh', overflowY: 'auto', display: 'flex', flexDirection: 'column' }
const modalHeaderStyle: React.CSSProperties = { padding: '1.25rem 1.5rem', borderBottom: '1px solid var(--color-border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', position: 'sticky', top: 0, background: 'white', zIndex: 1 }

const LIMIT = 12

/** Sentinel <option> value that swaps the select for a free-text field. */
const NEW_GROUP = '__new_group__'

/**
 * The permission catalogue itself — add, rename or remove the things a role can
 * be granted.
 *
 * First of the three staff screens: this defines what exists, Roles bundles
 * them, Staff Accounts hands a role to a user.
 *
 * Built-in permissions (`isSystem`) are the ones the backend enforces with
 * `@RequirePermission()`. Their key cannot change and they cannot be deleted:
 * removing one would leave an endpoint demanding a permission nobody can hold,
 * locking every staff member out of it. Their label and group are still
 * editable, so the wording can be adjusted freely.
 *
 * A permission created here is inert until a developer puts its key on an
 * endpoint, which is why unwired ones are flagged rather than silently listed.
 */
export default function AdminPermissionsPage() {
  const qc = useQueryClient()
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState<Permission | null>(null)
  const [key, setKey] = useState('')
  const [label, setLabel] = useState('')
  const [groupName, setGroupName] = useState('')
  // `<datalist>` only surfaces its options once you type, and inside a scrolling
  // modal it often never appears at all — so the group picker is a real <select>
  // with an explicit "new group" escape hatch.
  const [newGroup, setNewGroup] = useState(false)
  const [formError, setFormError] = useState('')
  const [fieldErr, setFieldErr] = useState<{ key?: string; label?: string }>({})
  const [confirmId, setConfirmId] = useState<string | null>(null)
  const [deleteError, setDeleteError] = useState('')
  const [page, setPage] = useState(1)

  const { data: permissions = [], isLoading, isError, error: loadError, refetch } = useQuery({
    queryKey: ['admin', 'staff', 'permissions'],
    queryFn: () => adminService.staff.getPermissions(),
  })

  const totalPages = Math.max(1, Math.ceil(permissions.length / LIMIT))
  const safePage = Math.min(page, totalPages)
  // Slice first, then group, so each page shows headers only for what it holds
  const grouped = groupPermissions(permissions.slice((safePage - 1) * LIMIT, safePage * LIMIT))
  const existingGroups = [...new Set(permissions.map((p) => p.groupName))]

  function openCreate() {
    setEditing(null)
    setKey('')
    setLabel('')
    setGroupName('')
    setNewGroup(false)
    setFormError('')
    setFieldErr({})
    setShowForm(true)
  }

  function openEdit(p: Permission) {
    setEditing(p)
    setKey(p.key)
    setLabel(p.label)
    setGroupName(p.groupName)
    setNewGroup(false)
    setFormError('')
    setFieldErr({})
    setShowForm(true)
  }

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['admin', 'staff', 'permissions'] })
    // A deleted permission cascades out of every role, so those are stale too
    qc.invalidateQueries({ queryKey: ['admin', 'staff', 'roles'] })
    qc.invalidateQueries({ queryKey: ['admin', 'staff', 'accounts'] })
  }

  const saveMut = useMutation({
    mutationFn: () => {
      const payload = { key: key.trim(), label: label.trim(), groupName: groupName.trim() || 'Other' }
      return editing
        ? adminService.staff.updatePermission(editing.id, payload)
        : adminService.staff.createPermission(payload)
    },
    onSuccess: () => {
      invalidate()
      setShowForm(false)
    },
    onError: (e: unknown) => setFormError(getErrorMessage(e)),
  })

  const deleteMut = useMutation({
    mutationFn: (id: string) => adminService.staff.deletePermission(id),
    onSuccess: () => {
      invalidate()
      setConfirmId(null)
      setDeleteError('')
    },
    onError: (e: unknown) => setDeleteError(getErrorMessage(e)),
  })

  function submit(e: React.FormEvent) {
    e.preventDefault()
    setFormError('')
    const errs: { key?: string; label?: string } = {}
    if (!key.trim()) errs.key = 'Key is required'
    else if (!/^[a-z0-9]+([.-][a-z0-9]+)*$/.test(key.trim())) {
      errs.key = 'Lowercase words joined by dots or dashes, e.g. orders.cancel'
    }
    if (!label.trim()) errs.label = 'Label is required'
    setFieldErr(errs)
    if (Object.keys(errs).length > 0) return
    saveMut.mutate()
  }

  const target = permissions.find((p) => p.id === confirmId)

  return (
    <div className="admin-page">
      <style>{`
        @media (max-width: 767px) {
          .perm-row { flex-direction: column; align-items: flex-start !important; }
          .perm-row-actions { width: 100%; }
          .perm-row-actions button { flex: 1; }
        }
      `}</style>

      <div className="admin-page-header">
        <div>
          <h1 style={{ fontFamily: 'var(--font-heading)', fontSize: '1.75rem', fontWeight: 400, color: 'var(--color-text)', margin: 0 }}>Permissions</h1>
          <p style={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)', margin: '0.25rem 0 0', maxWidth: '58ch' }}>
            Step 1 of 3 — the list roles are built from. Built-in ones are enforced by the app and
            cannot be removed; ones you add here start working once a developer attaches them to a
            screen.
          </p>
        </div>
        <button style={btnPrimary} onClick={openCreate}>+ New Permission</button>
      </div>

      <div style={cardStyle}>
        {isError ? (
          <ListError error={loadError} onRetry={() => void refetch()} />
        ) : isLoading ? (
          <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--color-text-secondary)' }}>Loading permissions...</div>
        ) : (
          grouped.map((group) => (
            <div key={group.group}>
              <div style={{
                padding: '0.5rem 1rem',
                background: 'var(--color-surface-raised)',
                borderTop: '1px solid var(--color-border)',
                borderBottom: '1px solid var(--color-border)',
                fontSize: '0.75rem',
                fontWeight: 600,
                textTransform: 'uppercase',
                letterSpacing: '0.05em',
                color: 'var(--color-text-secondary)',
              }}>
                {group.group}
              </div>
              {group.permissions.map((p) => (
                <div
                  key={p.id}
                  className="perm-row"
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem', padding: '0.875rem 1rem', borderBottom: '1px solid var(--color-border)' }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: '0.9375rem', fontWeight: 600 }}>
                      {p.label}
                      {p.isSystem ? (
                        <span style={{ marginLeft: '0.5rem', fontSize: '0.6875rem', fontWeight: 500, padding: '0.0625rem 0.4rem', borderRadius: '999px', background: 'var(--color-surface-raised)', color: 'var(--color-primary)' }}>
                          built-in
                        </span>
                      ) : (
                        <span style={{ marginLeft: '0.5rem', fontSize: '0.6875rem', fontWeight: 500, padding: '0.0625rem 0.4rem', borderRadius: '999px', background: 'var(--color-warning-bg)', color: 'var(--color-warning)' }}>
                          not wired yet
                        </span>
                      )}
                    </div>
                    <code style={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>{p.key}</code>
                  </div>
                  <div className="perm-row-actions" style={{ display: 'flex', gap: '0.5rem', flexShrink: 0 }}>
                    <button style={btnSmall} onClick={() => openEdit(p)}>Edit</button>
                    <button
                      style={{ ...btnDanger, opacity: p.isSystem ? 0.4 : 1, cursor: p.isSystem ? 'not-allowed' : 'pointer' }}
                      disabled={p.isSystem}
                      title={p.isSystem ? 'Built-in permissions are enforced by the app and cannot be deleted' : undefined}
                      onClick={() => { setDeleteError(''); setConfirmId(p.id) }}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ))
        )}
      </div>

      <Pagination
        page={safePage}
        totalPages={totalPages}
        total={permissions.length}
        limit={LIMIT}
        onPageChange={setPage}
      />

      {showForm && (
        <div style={overlayStyle} onClick={() => setShowForm(false)}>
          <div style={modalStyle} onClick={(e) => e.stopPropagation()}>
            <div style={modalHeaderStyle}>
              <h3 style={{ fontFamily: 'var(--font-heading)', fontSize: '1.25rem', fontWeight: 400, margin: 0 }}>
                {editing ? 'Edit Permission' : 'New Permission'}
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

              {!editing && (
                <div style={{ marginBottom: '1rem', padding: '0.75rem', borderRadius: 'var(--radius-md)', background: 'var(--color-warning-bg)', color: 'var(--color-warning)', fontSize: '0.8125rem' }}>
                  A new permission can be added to roles straight away, but it only starts blocking
                  anything once a developer attaches its key to a screen or action.
                </div>
              )}

              <div style={{ marginBottom: '1.25rem' }}>
                <label style={labelStyle}>Key *</label>
                <input
                  style={{ ...inputStyle, borderColor: fieldErr.key ? 'var(--color-error)' : 'var(--color-border)', fontFamily: 'monospace', opacity: editing?.isSystem ? 0.6 : 1 }}
                  value={key}
                  onChange={(e) => setKey(e.target.value)}
                  placeholder="orders.cancel"
                  maxLength={100}
                  disabled={editing?.isSystem}
                />
                <div style={hintStyle}>
                  {editing?.isSystem
                    ? 'The app checks this permission by key, so it cannot be renamed.'
                    : 'Lowercase words joined by dots, e.g. orders.cancel'}
                </div>
                {fieldErr.key && <div style={{ color: 'var(--color-error)', fontSize: '0.8125rem', marginTop: '0.25rem' }}>{fieldErr.key}</div>}
              </div>

              <div style={{ marginBottom: '1.25rem' }}>
                <label style={labelStyle}>Label *</label>
                <input
                  style={{ ...inputStyle, borderColor: fieldErr.label ? 'var(--color-error)' : 'var(--color-border)' }}
                  value={label}
                  onChange={(e) => setLabel(capInput(e, 'words'))}
                  placeholder="Cancel orders"
                  maxLength={150}
                />
                <div style={hintStyle}>What appears on the checkbox when building a role</div>
                {fieldErr.label && <div style={{ color: 'var(--color-error)', fontSize: '0.8125rem', marginTop: '0.25rem' }}>{fieldErr.label}</div>}
              </div>

              <div style={{ marginBottom: '1.25rem' }}>
                <label style={labelStyle}>Group</label>
                {newGroup ? (
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <input
                      style={inputStyle}
                      value={groupName}
                      onChange={(e) => setGroupName(capInput(e, 'words'))}
                      placeholder="e.g. Reporting"
                      maxLength={100}
                      autoFocus
                    />
                    <button
                      type="button"
                      style={{ ...btnSecondary, flexShrink: 0, padding: '0.625rem 0.875rem' }}
                      onClick={() => { setNewGroup(false); setGroupName(existingGroups[0] ?? '') }}
                    >
                      Pick existing
                    </button>
                  </div>
                ) : (
                  <select
                    style={inputStyle}
                    value={existingGroups.includes(groupName) ? groupName : ''}
                    onChange={(e) => {
                      if (e.target.value === NEW_GROUP) {
                        setNewGroup(true)
                        setGroupName('')
                      } else {
                        setGroupName(e.target.value)
                      }
                    }}
                  >
                    <option value="">Other</option>
                    {existingGroups.map((g) => <option key={g} value={g}>{g}</option>)}
                    <option value={NEW_GROUP}>+ New group...</option>
                  </select>
                )}
                <div style={hintStyle}>Just for tidiness — groups the checkboxes together. Defaults to "Other".</div>
              </div>

              <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
                <button type="button" style={btnSecondary} onClick={() => setShowForm(false)}>Cancel</button>
                <button type="submit" style={{ ...btnPrimary, opacity: saveMut.isPending ? 0.6 : 1 }} disabled={saveMut.isPending}>
                  {saveMut.isPending ? 'Saving...' : editing ? 'Save Changes' : 'Create Permission'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={confirmId !== null}
        title="Delete permission?"
        message={
          target
            ? `"${target.label}" will be removed from every role that has it. This cannot be undone.`
            : 'This permission will be removed from every role that has it.'
        }
        confirmLabel="Delete"
        onCancel={() => { setConfirmId(null); setDeleteError('') }}
        onConfirm={() => confirmId && deleteMut.mutate(confirmId)}
        isPending={deleteMut.isPending}
        error={deleteError || undefined}
      />
    </div>
  )
}
