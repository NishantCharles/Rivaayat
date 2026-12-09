import { useEffect, useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { adminService, AI_IMAGE_STYLES } from '@/services/admin.service'
import type { AiImageStyle } from '@/services/admin.service'
import type { ProductImage } from '@/types/api.types'
import ConfirmModal from '@/components/admin/ConfirmModal'
import { getErrorMessage } from '@/lib/error'
import { btnType, labelType } from '@/lib/ui'
import { capInput } from '@/lib/capitalize'

const cardStyle: React.CSSProperties = { background: 'white', padding: '1.5rem', borderRadius: 'var(--radius-lg)', boxShadow: 'var(--shadow-sm)', marginBottom: '1.5rem' }
const cardTitle: React.CSSProperties = { fontFamily: 'var(--font-heading)', fontSize: '1.125rem', fontWeight: 400, color: 'var(--color-text)', margin: 0 }
const stepLabel: React.CSSProperties = { display: 'block', marginBottom: '0.5rem', ...labelType }
const hint: React.CSSProperties = { fontSize: '0.75rem', color: 'var(--color-text-secondary)', margin: '0.25rem 0 0' }
const btnPrimary: React.CSSProperties = { background: 'var(--color-primary)', color: 'white', padding: '0.625rem 1.25rem', borderRadius: 'var(--radius-md)', border: 'none', cursor: 'pointer', fontFamily: 'var(--font-body)', minHeight: '2.75rem', ...btnType }
const btnQuiet: React.CSSProperties = { background: 'transparent', color: 'var(--color-text)', padding: '0.5rem 0.75rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--color-border)', cursor: 'pointer', fontFamily: 'var(--font-body)', minHeight: '2.25rem', ...btnType }
const inputStyle: React.CSSProperties = { width: '100%', padding: '0.625rem 0.75rem', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)', fontSize: '0.9375rem', outline: 'none', fontFamily: 'var(--font-body)', boxSizing: 'border-box', background: 'white' }

const STYLE_INFO: Record<AiImageStyle, { label: string; note: string }> = {
  studio: { label: 'Studio', note: 'Clean ivory backdrop' },
  lifestyle: { label: 'Lifestyle', note: 'Worn at a celebration' },
  heritage: { label: 'Heritage', note: 'Haveli courtyard' },
  editorial: { label: 'Editorial', note: 'Dramatic, dark backdrop' },
  detail: { label: 'Close-up detail', note: 'Fabric and embroidery' },
}
const MAX_STYLES = 4

/**
 * AI product imagery (FR-11.1 – FR-11.4): pick a base photo, ask for styles,
 * preview what comes back, publish only the ones worth showing.
 *
 * ⚠️ Generated images arrive **hidden**. Nothing reaches the storefront until
 * an admin publishes it here (or with SHOW in the grid above) — the SRS forbids
 * automatic publishing, and the API enforces it independently.
 */
export default function AiImageStudio({ productId, images }: { productId: string; images: ProductImage[] }) {
  const qc = useQueryClient()
  const baseCandidates = images.filter((i) => i.source !== 'ai_generated')
  const generated = images.filter((i) => i.source === 'ai_generated')

  const [pickedBaseId, setBaseId] = useState<string>('')
  const [styles, setStyles] = useState<AiImageStyle[]>(['studio', 'heritage'])
  const [prompt, setPrompt] = useState('')
  const [chosen, setChosen] = useState<string[]>([])
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [preview, setPreview] = useState<number | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null)

  // The admin's pick while it still exists, else the main photo.
  const baseId = baseCandidates.some((i) => i.id === pickedBaseId) ? pickedBaseId : (baseCandidates[0]?.id ?? '')

  const { data: provider, error: providerError } = useQuery({
    queryKey: ['admin', 'ai-images', 'provider'],
    queryFn: () => adminService.products.aiProvider(),
    staleTime: 5 * 60_000,
  })

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['admin', 'product-images', productId] })
    qc.invalidateQueries({ queryKey: ['admin', 'product', productId] })
  }

  const generateMut = useMutation({
    mutationFn: () => adminService.products.generateAiImages(productId, {
      baseImageId: baseId,
      styles,
      ...(prompt.trim() ? { prompt: prompt.trim() } : {}),
    }),
    onSuccess: (res) => {
      setError('')
      setNotice(
        `${res.images.length} image${res.images.length === 1 ? '' : 's'} generated — review them below and publish the ones you want.`
        + (res.failures.length ? ` Not generated: ${res.failures.join('; ')}` : ''),
      )
      refresh()
    },
    onError: (e) => { setNotice(''); setError(getErrorMessage(e)) },
  })

  const publishMut = useMutation({
    mutationFn: (ids: string[]) => adminService.products.publishAiImages(productId, ids),
    onSuccess: (_res, ids) => {
      setChosen([])
      setError('')
      setNotice(`${ids.length} image${ids.length === 1 ? '' : 's'} published to the storefront.`)
      refresh()
    },
    onError: (e) => setError(getErrorMessage(e)),
  })

  const hideMut = useMutation({
    mutationFn: (imageId: string) => adminService.products.updateImage(productId, imageId, { isSelected: false }),
    onSuccess: () => { setError(''); refresh() },
    onError: (e) => setError(getErrorMessage(e)),
  })

  const deleteMut = useMutation({
    mutationFn: (imageId: string) => adminService.products.removeImage(productId, imageId),
    onSuccess: (_r, imageId) => {
      setChosen((c) => c.filter((x) => x !== imageId))
      setConfirmDelete(null)
      setPreview(null)
      refresh()
    },
    onError: (e) => { setError(getErrorMessage(e)); setConfirmDelete(null) },
  })

  const toggleStyle = (s: AiImageStyle) => {
    setStyles((cur) => cur.includes(s) ? cur.filter((x) => x !== s) : cur.length >= MAX_STYLES ? cur : [...cur, s])
  }
  const toggleChosen = (id: string) => setChosen((c) => c.includes(id) ? c.filter((x) => x !== id) : [...c, id])

  const unpublished = generated.filter((g) => !g.isSelected)
  const canGenerate = !!baseId && styles.length > 0 && !generateMut.isPending

  // Keyboard for the preview: Esc closes, arrows step through.
  useEffect(() => {
    if (preview === null) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPreview(null)
      if (e.key === 'ArrowRight') setPreview((p) => (p === null ? p : (p + 1) % generated.length))
      if (e.key === 'ArrowLeft') setPreview((p) => (p === null ? p : (p - 1 + generated.length) % generated.length))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [preview, generated.length])

  const current = preview !== null ? generated[preview] : null

  return (
    <div style={cardStyle}>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '1rem', marginBottom: '1rem', flexWrap: 'wrap' }}>
        <div>
          <h2 style={cardTitle}>AI Image Studio</h2>
          <p style={hint}>Generate styled photos from one base photo. New images stay hidden until you publish them.</p>
        </div>
        {provider && (
          <span
            title={provider.isAi ? 'Images are generated by the configured AI service.' : 'No AI service is configured yet: the studio frames your photo on each style\'s backdrop instead. Add AI_IMAGE_API_KEY on the server to switch to AI generation.'}
            style={{ fontSize: '0.75rem', fontWeight: 600, padding: '0.25rem 0.625rem', borderRadius: '999px', background: provider.isAi ? 'var(--color-success-bg)' : 'var(--color-marigold-bg)', color: provider.isAi ? 'var(--color-success)' : 'var(--color-marigold-text)' }}
          >
            {provider.provider}
          </span>
        )}
      </div>
      {providerError && <p style={{ ...hint, color: 'var(--color-error)' }}>{getErrorMessage(providerError)}</p>}

      {/* 1. Base photo */}
      <div style={{ marginBottom: '1.25rem' }}>
        <span style={stepLabel}>1 · Base photo</span>
        {baseCandidates.length === 0 ? (
          <p style={{ ...hint, margin: 0 }}>Upload a clear photo of the garment under Product Images first — every style is made from it.</p>
        ) : (
          <div role="radiogroup" aria-label="Base photo" style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
            {baseCandidates.map((img) => (
              <button
                key={img.id}
                type="button"
                role="radio"
                aria-checked={baseId === img.id}
                onClick={() => setBaseId(img.id)}
                style={{ padding: 0, border: baseId === img.id ? '2px solid var(--color-primary)' : '1px solid var(--color-border)', background: 'none', cursor: 'pointer', borderRadius: 'var(--radius-md)', lineHeight: 0 }}
              >
                <img src={img.url} alt="" style={{ width: 64, height: 80, objectFit: 'cover', display: 'block', borderRadius: 'var(--radius-md)' }} />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* 2. Styles */}
      <div style={{ marginBottom: '1.25rem' }}>
        <span style={stepLabel}>2 · Styles (up to {MAX_STYLES}, one image each)</span>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
          {AI_IMAGE_STYLES.map((s) => {
            const on = styles.includes(s)
            const full = !on && styles.length >= MAX_STYLES
            return (
              <label
                key={s}
                style={{
                  display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.5rem 0.75rem', cursor: full ? 'not-allowed' : 'pointer',
                  border: `1px solid ${on ? 'var(--color-primary)' : 'var(--color-border)'}`, borderRadius: 'var(--radius-md)', opacity: full ? 0.5 : 1,
                }}
              >
                <input type="checkbox" checked={on} disabled={full} onChange={() => toggleStyle(s)} />
                <span>
                  <span style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600 }}>{STYLE_INFO[s].label}</span>
                  <span style={{ display: 'block', fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>{STYLE_INFO[s].note}</span>
                </span>
              </label>
            )
          })}
        </div>
      </div>

      <div style={{ marginBottom: '1.25rem' }}>
        <label style={stepLabel} htmlFor="ai-prompt">3 · Extra direction (optional)</label>
        <input
          id="ai-prompt"
          style={inputStyle}
          value={prompt}
          maxLength={500}
          onChange={(e) => setPrompt(capInput(e, 'first'))}
          placeholder="e.g. Emphasise the zardozi on the collar"
          disabled={provider ? !provider.isAi : false}
        />
        {provider && !provider.isAi && <p style={hint}>Used once an AI service is configured.</p>}
      </div>

      <button type="button" style={{ ...btnPrimary, opacity: canGenerate ? 1 : 0.6, cursor: canGenerate ? 'pointer' : 'not-allowed' }} disabled={!canGenerate} onClick={() => generateMut.mutate()}>
        {generateMut.isPending ? `Generating ${styles.length} image${styles.length === 1 ? '' : 's'}…` : `Generate ${styles.length} image${styles.length === 1 ? '' : 's'}`}
      </button>
      {generateMut.isPending && provider?.isAi && <p style={hint}>An AI service can take up to a minute per image. Keep this page open.</p>}

      {error && <p role="alert" style={{ marginTop: '0.75rem', fontSize: '0.8125rem', color: 'var(--color-error)', background: 'var(--color-error-bg)', padding: '0.5rem 0.75rem', borderRadius: 'var(--radius-md)' }}>{error}</p>}
      {notice && <p role="status" style={{ marginTop: '0.75rem', fontSize: '0.8125rem', color: 'var(--color-success)', background: 'var(--color-success-bg)', padding: '0.5rem 0.75rem', borderRadius: 'var(--radius-md)' }}>{notice}</p>}

      {/* Review + publish */}
      <div style={{ marginTop: '1.5rem', borderTop: '1px solid var(--color-border)', paddingTop: '1.25rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', flexWrap: 'wrap', marginBottom: '0.75rem' }}>
          <span style={{ ...labelType }}>Generated images ({generated.length})</span>
          {unpublished.length > 0 && (
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              <button type="button" style={btnQuiet} onClick={() => setChosen(chosen.length === unpublished.length ? [] : unpublished.map((u) => u.id))}>
                {chosen.length === unpublished.length ? 'Clear selection' : 'Select all hidden'}
              </button>
              <button
                type="button"
                style={{ ...btnPrimary, minHeight: '2.25rem', padding: '0.5rem 1rem', opacity: chosen.length ? 1 : 0.6 }}
                disabled={!chosen.length || publishMut.isPending}
                onClick={() => publishMut.mutate(chosen)}
              >
                {publishMut.isPending ? 'Publishing…' : `Publish selected (${chosen.length})`}
              </button>
            </div>
          )}
        </div>

        {generated.length === 0 ? (
          <p style={{ ...hint, margin: 0 }}>Nothing generated yet.</p>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(8.5rem, 1fr))', gap: '0.75rem' }}>
            {generated.map((img, i) => (
              <div key={img.id} style={{ border: `1px solid ${chosen.includes(img.id) ? 'var(--color-primary)' : 'var(--color-border)'}`, borderRadius: 'var(--radius-md)', overflow: 'hidden', background: 'white' }}>
                <button type="button" onClick={() => setPreview(i)} aria-label="Preview image" style={{ display: 'block', width: '100%', padding: 0, border: 'none', cursor: 'zoom-in', background: 'var(--color-surface-raised)', lineHeight: 0 }}>
                  <img src={img.url} alt="" style={{ width: '100%', aspectRatio: '3 / 4', objectFit: 'cover', display: 'block' }} />
                </button>
                <div style={{ padding: '0.5rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.25rem' }}>
                  {img.isSelected ? (
                    <>
                      <span style={{ fontSize: '0.6875rem', fontWeight: 700, letterSpacing: '0.06em', color: 'var(--color-success)' }}>LIVE</span>
                      <button type="button" style={{ ...btnQuiet, minHeight: 'auto', padding: '0.25rem 0.5rem' }} disabled={hideMut.isPending} onClick={() => hideMut.mutate(img.id)}>Hide</button>
                    </>
                  ) : (
                    <label style={{ display: 'flex', alignItems: 'center', gap: '0.375rem', fontSize: '0.75rem', cursor: 'pointer' }}>
                      <input type="checkbox" checked={chosen.includes(img.id)} onChange={() => toggleChosen(img.id)} />
                      Select
                    </label>
                  )}
                  <button type="button" aria-label="Delete image" title="Delete" style={{ ...btnQuiet, minHeight: 'auto', padding: '0.25rem 0.5rem', color: 'var(--color-error)' }} onClick={() => setConfirmDelete(img.id)}>×</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {current && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgb(26 23 20 / 0.8)', zIndex: 2000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}
          onClick={() => setPreview(null)}
        >
          <div role="dialog" aria-modal="true" aria-label="Image preview" onClick={(e) => e.stopPropagation()} style={{ background: 'white', borderRadius: 'var(--radius-lg)', padding: '1rem', maxWidth: 'min(42rem, 100%)', width: '100%' }}>
            <img src={current.url} alt="" style={{ width: '100%', maxHeight: '70vh', objectFit: 'contain', display: 'block', background: 'var(--color-surface-raised)' }} />
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', marginTop: '0.75rem', flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button type="button" style={btnQuiet} onClick={() => setPreview((p) => (p === null ? p : (p - 1 + generated.length) % generated.length))} aria-label="Previous image">‹</button>
                <button type="button" style={btnQuiet} onClick={() => setPreview((p) => (p === null ? p : (p + 1) % generated.length))} aria-label="Next image">›</button>
                <span style={{ alignSelf: 'center', fontSize: '0.8125rem', color: 'var(--color-text-secondary)' }}>{(preview ?? 0) + 1} / {generated.length}</span>
              </div>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                {current.isSelected ? (
                  <button type="button" style={btnQuiet} disabled={hideMut.isPending} onClick={() => hideMut.mutate(current.id)}>Hide from storefront</button>
                ) : (
                  <button type="button" style={btnPrimary} disabled={publishMut.isPending} onClick={() => publishMut.mutate([current.id])}>Publish this image</button>
                )}
                <button type="button" style={btnQuiet} onClick={() => setPreview(null)}>Close</button>
              </div>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={!!confirmDelete}
        title="Delete generated image"
        message="This removes the image for good. Generate again if you need another."
        isPending={deleteMut.isPending}
        onConfirm={() => confirmDelete && deleteMut.mutate(confirmDelete)}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  )
}
