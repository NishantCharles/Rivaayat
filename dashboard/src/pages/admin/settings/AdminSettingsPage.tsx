import { useState, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { adminSettingsService } from '@/services/settings.service'
import type { Setting } from '@/services/settings.service'
import { getErrorMessage } from '@/lib/error'
import { btnType } from '@/lib/ui'
import ListError from '@/components/admin/ListError'
import { capInput } from '@/lib/capitalize'
import type { CapMode } from '@/lib/capitalize'

/* Text settings that are display copy, not codes. Every other text setting is
   left exactly as typed: `payment_provider` / `courier_provider` are looked up
   case-sensitively by the API, and rates, GSTIN, PIN and phone are codes. */
const CAPITALISED_SETTINGS: Partial<Record<string, CapMode>> = {
  invoice_shop_name: 'words',
  invoice_shop_address: 'first',
  invoice_footer_note: 'first',
  whatsapp_chat_message: 'first',
}

const cardStyle: React.CSSProperties = { background: 'white', borderRadius: 'var(--radius-lg)', boxShadow: 'var(--shadow-sm)', overflow: 'hidden', marginBottom: '1.5rem' }
const btnPrimary: React.CSSProperties = { background: 'var(--color-primary)', color: 'white', padding: '0.625rem 1.25rem', borderRadius: 'var(--radius-md)', fontWeight: 600, border: 'none', cursor: 'pointer', fontSize: '0.9375rem', fontFamily: 'var(--font-body)', minHeight: '2.75rem', ...btnType }
const inputStyle: React.CSSProperties = { width: '100%', padding: '0.625rem 0.75rem', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)', fontSize: '0.9375rem', fontFamily: 'var(--font-body)', color: 'var(--color-text)', background: 'white', minHeight: '2.75rem' }

/**
 * Shop settings.
 *
 * The form is **generated from whatever rows the API returns** — each carries
 * its own `label`, `description` and `valueType`. Adding a setting is therefore
 * a backend migration alone; this page needs no change. Do not hardcode a field
 * list here, or the two will drift.
 *
 * ⚠️ Values are edited as strings and sent as strings, booleans included
 * (`'true'` / `'false'`). The column is TEXT and the API parses; sending a real
 * boolean would create a second shape reaching the same column.
 *
 * ⚠️ Only changed keys are sent. A PATCH carrying every field would overwrite a
 * value another admin changed while this page sat open.
 */
export default function AdminSettingsPage() {
  const qc = useQueryClient()
  const [draft, setDraft] = useState<Record<string, string>>({})
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)

  const { data: settings, isLoading, isError, error: loadError, refetch } = useQuery({
    queryKey: ['admin', 'settings'],
    queryFn: () => adminSettingsService.getAll(),
  })

  useEffect(() => {
    if (settings) setDraft(Object.fromEntries(settings.map((s) => [s.key, s.value])))
  }, [settings])

  const changed = (settings ?? []).filter((s) => draft[s.key] !== undefined && draft[s.key] !== s.value)
  const dirty = changed.length > 0

  const saveMut = useMutation({
    mutationFn: () =>
      adminSettingsService.update(Object.fromEntries(changed.map((s) => [s.key, draft[s.key]]))),
    onSuccess: () => {
      setError('')
      setSaved(true)
      qc.invalidateQueries({ queryKey: ['admin', 'settings'] })
      setTimeout(() => setSaved(false), 3000)
    },
    onError: (e: unknown) => setError(getErrorMessage(e)),
  })

  function set(key: string, value: string) {
    setDraft((d) => ({ ...d, [key]: value }))
    setSaved(false)
  }

  // Grouped by key prefix so the invoice fields read as one block rather than an
  // alphabetical jumble. Anything without a known prefix falls under "Shop".
  const groups: { title: string; hint?: string; rows: Setting[] }[] = []
  if (settings) {
    const invoice = settings.filter((s) => s.key.startsWith('invoice_'))
    const exchange = settings.filter((s) => s.key.startsWith('exchange_'))
    const chat = settings.filter((s) => s.key.startsWith('whatsapp_chat_'))
    const rest = settings.filter((s) => !s.key.startsWith('invoice_') && !s.key.startsWith('exchange_') && !s.key.startsWith('whatsapp_chat_'))
    if (rest.length) groups.push({ title: 'Shop', rows: rest })
    if (exchange.length) {
      groups.push({
        title: 'Exchange policy',
        hint: 'Rivaayat is exchange-only: after delivery a customer may ask to exchange a piece, never for a refund. Switching exchanges off affects orders placed from then on; earlier orders keep the right they were sold with.',
        rows: exchange,
      })
    }
    if (chat.length) {
      groups.push({
        title: 'WhatsApp chat button',
        hint: 'The floating button on every storefront page. Customers tap it to open a WhatsApp chat with this number.',
        rows: chat,
      })
    }
    if (invoice.length) {
      groups.push({
        title: 'Invoice & packing slip',
        hint: 'Printed at the top of every invoice and packing slip. A field left blank is left off the document entirely — nothing is filled in on your behalf.',
        rows: invoice,
      })
    }
  }

  return (
    <div className="admin-page">
      <style>{`
        @media (max-width: 767px) {
          .set-row { grid-template-columns: 1fr !important; gap: 0.5rem !important; }
        }
      `}</style>

      <div className="admin-page-header">
        <div>
          <h1 style={{ fontFamily: 'var(--font-heading)', fontSize: '1.75rem', fontWeight: 400, color: 'var(--color-text)', margin: 0 }}>Settings</h1>
          <p style={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)', margin: '0.25rem 0 0', maxWidth: '62ch' }}>
            Shop-wide options. Changes apply to new activity — see each note.
          </p>
        </div>
        <button
          style={{ ...btnPrimary, opacity: !dirty || saveMut.isPending ? 0.5 : 1, cursor: dirty ? 'pointer' : 'default' }}
          disabled={!dirty || saveMut.isPending}
          onClick={() => saveMut.mutate()}
        >
          {saveMut.isPending ? 'Saving...' : `Save${dirty ? ` (${changed.length})` : ''}`}
        </button>
      </div>

      {error && (
        <div style={{ marginBottom: '1rem', padding: '0.75rem 1rem', borderRadius: 'var(--radius-md)', background: 'var(--color-error-bg)', color: 'var(--color-error)', fontSize: '0.875rem' }}>
          {error}
        </div>
      )}
      {saved && (
        <div style={{ marginBottom: '1rem', padding: '0.75rem 1rem', borderRadius: 'var(--radius-md)', background: 'var(--color-success-bg)', color: 'var(--color-success)', fontSize: '0.875rem' }}>
          Saved.
        </div>
      )}

      {isError ? (
          <ListError error={loadError} onRetry={() => void refetch()} />
        ) : isLoading ? (
        <div style={{ ...cardStyle, padding: '2rem', textAlign: 'center', color: 'var(--color-text-secondary)' }}>
          Loading settings...
        </div>
      ) : (
        groups.map((group) => (
          <div key={group.title} style={cardStyle}>
            <div style={{ padding: '1rem 1.25rem', borderBottom: '1px solid var(--color-border)' }}>
              <h2 style={{ margin: 0, fontSize: '1rem', fontWeight: 600, color: 'var(--color-text)' }}>{group.title}</h2>
              {group.hint && (
                <p style={{ margin: '0.25rem 0 0', fontSize: '0.8125rem', color: 'var(--color-text-secondary)', maxWidth: '70ch' }}>
                  {group.hint}
                </p>
              )}
            </div>

            {group.rows.map((s, i) => (
              <div
                key={s.key}
                className="set-row"
                style={{
                  display: 'grid', gridTemplateColumns: '1fr 20rem', gap: '1.5rem',
                  alignItems: 'start', padding: '1.125rem 1.25rem',
                  borderTop: i === 0 ? 'none' : '1px solid var(--color-border)',
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <label htmlFor={`set-${s.key}`} style={{ display: 'block', fontWeight: 600, fontSize: '0.9375rem' }}>
                    {s.label || s.key}
                  </label>
                  {s.description && (
                    <p style={{ margin: '0.25rem 0 0', fontSize: '0.8125rem', color: 'var(--color-text-secondary)', maxWidth: '62ch' }}>
                      {s.description}
                    </p>
                  )}
                </div>

                <div>
                  {s.valueType === 'boolean' ? (
                    <select
                      id={`set-${s.key}`}
                      style={inputStyle}
                      value={draft[s.key] === 'true' ? 'true' : 'false'}
                      onChange={(e) => set(s.key, e.target.value)}
                    >
                      <option value="true">On</option>
                      <option value="false">Off</option>
                    </select>
                  ) : s.valueType === 'number' ? (
                    <input
                      id={`set-${s.key}`}
                      type="number"
                      style={inputStyle}
                      value={draft[s.key] ?? ''}
                      onChange={(e) => set(s.key, e.target.value)}
                    />
                  ) : (
                    /* Multi-line for the address and the footer note: their line
                       breaks are printed on the document, so a single-line input
                       would quietly make them unusable. */
                    <textarea
                      id={`set-${s.key}`}
                      rows={s.key === 'invoice_shop_address' || s.key === 'invoice_footer_note' ? 3 : 1}
                      style={{ ...inputStyle, resize: 'vertical', minHeight: '2.75rem', lineHeight: 1.5 }}
                      value={draft[s.key] ?? ''}
                      placeholder="Leave blank to omit"
                      onChange={(e) => {
                        const mode = CAPITALISED_SETTINGS[s.key]
                        set(s.key, mode ? capInput(e, mode) : e.target.value)
                      }}
                    />
                  )}
                </div>
              </div>
            ))}
          </div>
        ))
      )}

      {dirty && (
        <p style={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)' }}>
          {changed.length} unsaved change{changed.length === 1 ? '' : 's'} — nothing has been applied yet.
        </p>
      )}
    </div>
  )
}
