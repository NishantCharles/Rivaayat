import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { adminPolicyService } from '@/services/policy.service'
import type { Policy } from '@/services/policy.service'
import ConfirmModal from '@/components/admin/ConfirmModal'
import { getErrorMessage } from '@/lib/error'
import { btnType, labelType } from '@/lib/ui'
import ListError from '@/components/admin/ListError'
import { capInput } from '@/lib/capitalize'

const cardStyle: React.CSSProperties = { background: 'white', borderRadius: 'var(--radius-lg)', boxShadow: 'var(--shadow-sm)', overflow: 'hidden', marginBottom: '1.5rem' }
const inputStyle: React.CSSProperties = { width: '100%', padding: '0.625rem 0.75rem', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)', fontSize: '0.9375rem', outline: 'none', fontFamily: 'var(--font-body)', boxSizing: 'border-box', background: 'white', minHeight: '2.75rem' }
const labelStyle: React.CSSProperties = { fontSize: '0.8125rem', fontWeight: 600, color: 'var(--color-text)', marginBottom: '0.375rem', display: 'block', ...labelType }
const hintStyle: React.CSSProperties = { fontSize: '0.75rem', color: 'var(--color-text-secondary)', marginTop: '0.25rem' }
const btnPrimary: React.CSSProperties = { background: 'var(--color-primary)', color: 'white', padding: '0.625rem 1.25rem', borderRadius: 'var(--radius-md)', fontWeight: 600, border: 'none', cursor: 'pointer', fontSize: '0.9375rem', fontFamily: 'var(--font-body)', minHeight: '2.75rem', ...btnType }
const btnSmall: React.CSSProperties = { background: 'transparent', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)', padding: '0.5rem 0.75rem', fontSize: '0.8125rem', cursor: 'pointer', fontFamily: 'var(--font-body)', color: 'var(--color-text)', minHeight: '2.75rem', ...btnType }
const btnDanger: React.CSSProperties = { ...btnSmall, color: 'var(--color-error)', borderColor: 'var(--color-error-border)', ...btnType }
const overlayStyle: React.CSSProperties = { position: 'fixed', inset: 0, background: 'rgb(26 23 20 / 0.45)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }
const modalStyle: React.CSSProperties = { background: 'white', borderRadius: 'var(--radius-lg)', boxShadow: 'var(--shadow-xl)', width: '100%', maxWidth: '760px', maxHeight: '92vh', overflowY: 'auto' }

/**
 * Policy pages — privacy, terms, returns, shipping, and anything else the shop
 * needs to publish.
 *
 * Content is plain text, not HTML: accepting markup from a form means
 * sanitising it before it reaches a customer's browser, and a policy reads fine
 * as paragraphs. Blank lines separate paragraphs on the public page.
 *
 * The four starter pages ship **unpublished and empty**. Seeding invented legal
 * wording would put words in the shop's mouth that a customer could rely on.
 */
export default function AdminPoliciesPage() {
  const qc = useQueryClient()
  const [editing, setEditing] = useState<Policy | null>(null)
  const [creating, setCreating] = useState(false)
  const [slug, setSlug] = useState('')
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [isPublished, setIsPublished] = useState(false)
  const [formError, setFormError] = useState('')
  const [fieldErr, setFieldErr] = useState<{ slug?: string; title?: string }>({})
  const [confirmId, setConfirmId] = useState<string | null>(null)

  const { data: policies = [], isLoading, isError, error: loadError, refetch } = useQuery({
    queryKey: ['admin', 'policies'],
    queryFn: () => adminPolicyService.getAll(),
  })

  const open = editing !== null || creating

  function openCreate() {
    setCreating(true); setEditing(null)
    setSlug(''); setTitle(''); setContent(''); setIsPublished(false)
    setFormError(''); setFieldErr({})
  }

  function openEdit(p: Policy) {
    setEditing(p); setCreating(false)
    setSlug(p.slug); setTitle(p.title); setContent(p.content); setIsPublished(p.isPublished)
    setFormError(''); setFieldErr({})
  }

  function close() { setEditing(null); setCreating(false) }

  const saveMut = useMutation({
    mutationFn: () => {
      const payload = { slug: slug.trim(), title: title.trim(), content, isPublished }
      return editing
        ? adminPolicyService.update(editing.id, payload)
        : adminPolicyService.create(payload)
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin', 'policies'] }); close() },
    onError: (e: unknown) => setFormError(getErrorMessage(e)),
  })

  const deleteMut = useMutation({
    mutationFn: (id: string) => adminPolicyService.remove(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin', 'policies'] }); setConfirmId(null) },
  })

  function submit(e: React.FormEvent) {
    e.preventDefault()
    setFormError('')
    const errs: typeof fieldErr = {}
    if (!slug.trim()) errs.slug = 'Slug is required'
    else if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug.trim())) {
      errs.slug = 'Lowercase words joined by dashes, e.g. returns-policy'
    }
    if (title.trim().length < 2) errs.title = 'Title is required'
    setFieldErr(errs)
    if (Object.keys(errs).length > 0) return

    // Publishing something with no text would put an empty page in front of
    // customers, which is worse than the link not being there at all
    if (isPublished && content.trim().length < 20) {
      setFormError('Write the policy before publishing it — a published page with no text is worse than no page.')
      return
    }
    saveMut.mutate()
  }

  const target = policies.find((p) => p.id === confirmId)

  return (
    <div className="admin-page">
      <style>{`
        @media (max-width: 767px) {
          .pol-row { flex-direction: column; align-items: stretch !important; }
          .pol-actions { width: 100%; }
          .pol-actions button { flex: 1; }
        }
      `}</style>

      <div className="admin-page-header">
        <div>
          <h1 style={{ fontFamily: 'var(--font-heading)', fontSize: '1.75rem', fontWeight: 400, color: 'var(--color-text)', margin: 0 }}>Policies</h1>
          <p style={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)', margin: '0.25rem 0 0', maxWidth: '60ch' }}>
            Pages customers can read — privacy, terms, returns, shipping. A draft stays hidden from
            the storefront until you publish it.
          </p>
        </div>
        <button style={btnPrimary} onClick={openCreate}>+ New Page</button>
      </div>

      <div style={cardStyle}>
        {isError ? (
          <ListError error={loadError} onRetry={() => void refetch()} />
        ) : isLoading ? (
          <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--color-text-secondary)' }}>Loading policies...</div>
        ) : policies.length === 0 ? (
          <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--color-text-secondary)' }}>No policy pages yet.</div>
        ) : (
          policies.map((p, i) => (
            <div
              key={p.id}
              className="pol-row"
              style={{ padding: '1rem 1.25rem', borderTop: i === 0 ? 'none' : '1px solid var(--color-border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem' }}
            >
              <div style={{ minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <span style={{ fontWeight: 600, fontSize: '0.9375rem' }}>{p.title}</span>
                  <span style={{
                    fontSize: '0.6875rem', fontWeight: 600, padding: '0.0625rem 0.4rem', borderRadius: '999px',
                    background: p.isPublished ? 'var(--color-success-bg)' : 'var(--color-surface-raised)',
                    color: p.isPublished ? 'var(--color-success)' : 'var(--color-text-secondary)',
                  }}>
                    {p.isPublished ? 'Published' : 'Draft'}
                  </span>
                </div>
                <code style={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>/policy/{p.slug}</code>
                <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', marginTop: '0.25rem' }}>
                  Updated {new Date(p.updatedAt).toLocaleDateString('en-IN')}
                </div>
              </div>
              <div className="pol-actions" style={{ display: 'flex', gap: '0.5rem', flexShrink: 0 }}>
                <button style={btnSmall} onClick={() => openEdit(p)}>Edit</button>
                <button style={btnDanger} onClick={() => setConfirmId(p.id)}>Delete</button>
              </div>
            </div>
          ))
        )}
      </div>

      {open && (
        <div style={overlayStyle} onClick={close}>
          <div style={modalStyle} onClick={(e) => e.stopPropagation()}>
            <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid var(--color-border)', position: 'sticky', top: 0, background: 'white', zIndex: 1 }}>
              <h3 style={{ fontFamily: 'var(--font-heading)', fontSize: '1.25rem', fontWeight: 400, margin: 0 }}>
                {editing ? editing.title : 'New Page'}
              </h3>
            </div>

            <form onSubmit={submit} style={{ padding: '1.5rem' }}>
              {formError && (
                <div style={{ marginBottom: '1rem', padding: '0.75rem', borderRadius: 'var(--radius-md)', background: 'var(--color-error-bg)', color: 'var(--color-error)', fontSize: '0.875rem' }}>{formError}</div>
              )}

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1.25rem' }}>
                <div>
                  <label style={labelStyle}>Title *</label>
                  <input
                    style={{ ...inputStyle, borderColor: fieldErr.title ? 'var(--color-error)' : 'var(--color-border)' }}
                    value={title}
                    onChange={(e) => setTitle(capInput(e, 'words'))}
                    placeholder="Returns & Exchanges"
                    maxLength={150}
                  />
                  {fieldErr.title && <div style={{ color: 'var(--color-error)', fontSize: '0.8125rem', marginTop: '0.25rem' }}>{fieldErr.title}</div>}
                </div>
                <div>
                  <label style={labelStyle}>URL slug *</label>
                  <input
                    style={{ ...inputStyle, borderColor: fieldErr.slug ? 'var(--color-error)' : 'var(--color-border)', fontFamily: 'monospace' }}
                    value={slug}
                    onChange={(e) => setSlug(e.target.value)}
                    placeholder="returns"
                    maxLength={80}
                  />
                  <div style={hintStyle}>
                    Page lives at <code>/policy/{slug || 'slug'}</code>. Changing it breaks links already shared.
                  </div>
                  {fieldErr.slug && <div style={{ color: 'var(--color-error)', fontSize: '0.8125rem', marginTop: '0.25rem' }}>{fieldErr.slug}</div>}
                </div>
              </div>

              <div style={{ marginBottom: '1.25rem' }}>
                <label style={labelStyle}>Content</label>
                <textarea
                  style={{ ...inputStyle, minHeight: '20rem', resize: 'vertical', lineHeight: 1.6 }}
                  value={content}
                  onChange={(e) => setContent(capInput(e, 'first'))}
                  placeholder={'Write the policy here.\n\nLeave a blank line between paragraphs.'}
                  maxLength={60000}
                />
                <div style={hintStyle}>
                  Plain text — a blank line starts a new paragraph. HTML is not rendered.
                  {' '}{content.length.toLocaleString('en-IN')} characters.
                </div>
              </div>

              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1.5rem', cursor: 'pointer', minHeight: '2.75rem' }}>
                <input type="checkbox" checked={isPublished} onChange={(e) => setIsPublished(e.target.checked)} />
                <span style={{ fontSize: '0.9375rem' }}>Published — visible on the storefront</span>
              </label>

              <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
                <button type="button" style={btnSmall} onClick={close}>Cancel</button>
                <button type="submit" style={{ ...btnPrimary, opacity: saveMut.isPending ? 0.6 : 1 }} disabled={saveMut.isPending}>
                  {saveMut.isPending ? 'Saving...' : editing ? 'Save Changes' : 'Create Page'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={confirmId !== null}
        title="Delete policy page?"
        message={target ? `"${target.title}" and its content are removed for good. Unpublishing hides it without deleting.` : 'This page will be removed.'}
        confirmLabel="Delete"
        onCancel={() => { setConfirmId(null); deleteMut.reset() }}
        onConfirm={() => confirmId && deleteMut.mutate(confirmId)}
        isPending={deleteMut.isPending}
        error={deleteMut.isError ? getErrorMessage(deleteMut.error) : undefined}
      />
    </div>
  )
}
