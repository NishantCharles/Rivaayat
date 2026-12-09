import { useState, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { adminHomepageService } from '@/services/homepage.service'
import type { HomepageSection } from '@/services/homepage.service'
import { getErrorMessage } from '@/lib/error'
import { btnType } from '@/lib/ui'
import ListError from '@/components/admin/ListError'

const cardStyle: React.CSSProperties = { background: 'white', borderRadius: 'var(--radius-lg)', boxShadow: 'var(--shadow-sm)', overflow: 'hidden', marginBottom: '1.5rem' }
const btnPrimary: React.CSSProperties = { background: 'var(--color-primary)', color: 'white', padding: '0.625rem 1.25rem', borderRadius: 'var(--radius-md)', fontWeight: 600, border: 'none', cursor: 'pointer', fontSize: '0.9375rem', fontFamily: 'var(--font-body)', minHeight: '2.75rem', ...btnType }
const btnSmall: React.CSSProperties = { background: 'transparent', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)', padding: '0.5rem 0.75rem', fontSize: '0.8125rem', cursor: 'pointer', fontFamily: 'var(--font-body)', color: 'var(--color-text)', minHeight: '2.75rem', minWidth: '2.75rem', ...btnType }

/**
 * Ordering and hiding the blocks of the homepage.
 *
 * Reorder buttons rather than drag-and-drop: there are a dozen rows, and drag
 * needs a keyboard path anyway to be usable — two buttons are that path.
 *
 * ⚠️ The hero slider is not listed. It is the page header, its height is derived
 * from the navbar, and moving it below the fold would open the site on a
 * features strip. Banners inside it are managed on the Banners page.
 *
 * Sections cannot be created or deleted here: each one is a block of JSX, so a
 * new row would have nothing to render.
 */
export default function AdminHomepagePage() {
  const qc = useQueryClient()
  const [draft, setDraft] = useState<HomepageSection[]>([])
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)

  const { data: sections, isLoading, isError, error: loadError, refetch } = useQuery({
    queryKey: ['admin', 'homepage', 'sections'],
    queryFn: () => adminHomepageService.getAll(),
  })

  // The draft is what the buttons edit; nothing is written until Save, so an
  // accidental click can be undone by leaving the page.
  useEffect(() => {
    if (sections) setDraft(sections)
  }, [sections])

  const dirty =
    !!sections &&
    draft.some((d, i) => d.id !== sections[i]?.id || d.isVisible !== sections[i]?.isVisible)

  const saveMut = useMutation({
    mutationFn: () =>
      adminHomepageService.saveLayout(
        draft.map((s, i) => ({ id: s.id, sortOrder: i + 1, isVisible: s.isVisible })),
      ),
    onSuccess: () => {
      setError('')
      setSaved(true)
      qc.invalidateQueries({ queryKey: ['admin', 'homepage'] })
      setTimeout(() => setSaved(false), 3000)
    },
    onError: (e: unknown) => setError(getErrorMessage(e)),
  })

  function move(index: number, delta: number) {
    const target = index + delta
    if (target < 0 || target >= draft.length) return
    const next = [...draft]
    ;[next[index], next[target]] = [next[target], next[index]]
    setDraft(next)
    setSaved(false)
  }

  function toggle(index: number) {
    const next = [...draft]
    next[index] = { ...next[index], isVisible: !next[index].isVisible }
    setDraft(next)
    setSaved(false)
  }

  return (
    <div className="admin-page">
      <style>{`
        @media (max-width: 767px) {
          .hp-row { flex-direction: column; align-items: stretch !important; gap: 0.75rem; }
          .hp-actions { justify-content: space-between; }
        }
      `}</style>

      <div className="admin-page-header">
        <div>
          <h1 style={{ fontFamily: 'var(--font-heading)', fontSize: '1.75rem', fontWeight: 400, color: 'var(--color-text)', margin: 0 }}>Homepage Layout</h1>
          <p style={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)', margin: '0.25rem 0 0', maxWidth: '62ch' }}>
            The order customers see these blocks in, and which of them show at all.
          </p>
        </div>
        <button
          style={{ ...btnPrimary, opacity: !dirty || saveMut.isPending ? 0.5 : 1, cursor: !dirty ? 'default' : 'pointer' }}
          disabled={!dirty || saveMut.isPending}
          onClick={() => saveMut.mutate()}
        >
          {saveMut.isPending ? 'Saving...' : 'Save layout'}
        </button>
      </div>

      <div style={{ marginBottom: '1.25rem', padding: '0.75rem 1rem', borderRadius: 'var(--radius-md)', background: 'var(--color-surface-raised)', color: 'var(--color-text-secondary)', fontSize: '0.875rem' }}>
        The hero slider always stays at the top and is not listed here — its images are managed on
        the <strong>Banners</strong> page.
      </div>

      {error && (
        <div style={{ marginBottom: '1rem', padding: '0.75rem 1rem', borderRadius: 'var(--radius-md)', background: 'var(--color-error-bg)', color: 'var(--color-error)', fontSize: '0.875rem' }}>
          {error}
        </div>
      )}
      {saved && (
        <div style={{ marginBottom: '1rem', padding: '0.75rem 1rem', borderRadius: 'var(--radius-md)', background: 'var(--color-success-bg)', color: 'var(--color-success)', fontSize: '0.875rem' }}>
          Layout saved — open storefront tabs pick it up within a few seconds.
        </div>
      )}

      <div style={cardStyle}>
        {isError ? (
          <ListError error={loadError} onRetry={() => void refetch()} />
        ) : isLoading ? (
          <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--color-text-secondary)' }}>Loading layout...</div>
        ) : (
          draft.map((s, i) => (
            <div
              key={s.id}
              className="hp-row"
              style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem',
                padding: '1rem 1.25rem',
                borderTop: i === 0 ? 'none' : '1px solid var(--color-border)',
                opacity: s.isVisible ? 1 : 0.55,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', minWidth: 0 }}>
                <span style={{
                  width: '1.75rem', height: '1.75rem', flexShrink: 0, borderRadius: '999px',
                  background: 'var(--color-surface-raised)', color: 'var(--color-text-secondary)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: '0.8125rem', fontWeight: 600,
                }}>
                  {i + 1}
                </span>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 600, fontSize: '0.9375rem' }}>
                    {s.label}
                    {!s.isVisible && (
                      <span style={{ marginLeft: '0.5rem', fontSize: '0.6875rem', fontWeight: 600, padding: '0.0625rem 0.4rem', borderRadius: '999px', background: 'var(--color-surface-raised)', color: 'var(--color-text-secondary)' }}>
                        Hidden
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: '0.8125rem', color: 'var(--color-text-secondary)' }}>{s.description}</div>
                </div>
              </div>

              <div className="hp-actions" style={{ display: 'flex', gap: '0.5rem', flexShrink: 0 }}>
                <button
                  style={{ ...btnSmall, opacity: i === 0 ? 0.35 : 1 }}
                  disabled={i === 0}
                  aria-label={`Move ${s.label} up`}
                  onClick={() => move(i, -1)}
                >
                  ↑
                </button>
                <button
                  style={{ ...btnSmall, opacity: i === draft.length - 1 ? 0.35 : 1 }}
                  disabled={i === draft.length - 1}
                  aria-label={`Move ${s.label} down`}
                  onClick={() => move(i, 1)}
                >
                  ↓
                </button>
                <button style={{ ...btnSmall, minWidth: 'auto' }} onClick={() => toggle(i)}>
                  {s.isVisible ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {dirty && (
        <p style={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)' }}>
          Unsaved changes — nothing on the storefront has moved yet.
        </p>
      )}
    </div>
  )
}
