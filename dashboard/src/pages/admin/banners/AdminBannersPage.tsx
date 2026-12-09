import { useState, useRef, useCallback, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { adminService } from '@/services/admin.service'
import type { Banner } from '@/services/admin.service'
import ImageUploadInput from '@/components/admin/ImageUploadInput'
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
const modalStyle: React.CSSProperties = { background: 'white', borderRadius: 'var(--radius-lg)', boxShadow: 'var(--shadow-xl)', width: '100%', maxWidth: '680px', maxHeight: '92vh', overflowY: 'auto', display: 'flex', flexDirection: 'column' }
const modalHeaderStyle: React.CSSProperties = { padding: '1.25rem 1.5rem', borderBottom: '1px solid var(--color-border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', position: 'sticky', top: 0, background: 'white', zIndex: 1 }

/* ── 4 Royal Hero Presets (Right-Centric & Equal-Length Copy) ── */
const ROYAL_HERO_PRESETS = [
  {
    id: 'sherwani',
    badge: 'Slide 1',
    name: 'Imperial Sherwani',
    title: 'Imperial Sherwani Collection',
    heading: 'Crafted for the',
    headingAccent: 'Royal Presence.',
    description: 'Bespoke imperial couture tailored to your exact measurements. Experience hand-embroidered zardozi and raw silks for historic occasions.',
    imageUrl: '',
    imagePosition: '82% 50%',
    bgColor: '#001D00',
    linkUrl: '/shop/sherwani',
    sortOrder: 1,
  },
  {
    id: 'prince-coat',
    badge: 'Slide 2',
    name: 'Velvet Prince Coat',
    title: 'Bespoke Velvet Prince Coats',
    heading: 'Tailored to the',
    headingAccent: 'Highest Standard.',
    description: 'Architectural tailoring cut from Italian velvet and rich brocades. Every master stitch is sculpted to flatter your masculine silhouette.',
    imageUrl: '',
    imagePosition: '82% 50%',
    bgColor: '#001D00',
    linkUrl: '/shop/all',
    sortOrder: 2,
  },
  {
    id: 'kurta',
    badge: 'Slide 3',
    name: 'Silk Kurta Sets',
    title: 'Handcrafted Silk Kurta Sets',
    heading: 'Designed for the',
    headingAccent: 'Discerning Gentle.',
    description: 'Luminous mulberry silks and handloom linens tailored for ease. Subtle hand-embroidery and effortless drape for celebratory evenings.',
    imageUrl: '',
    imagePosition: '82% 50%',
    bgColor: '#001D00',
    linkUrl: '/shop/kurta',
    sortOrder: 3,
  },
  {
    id: 'atelier',
    badge: 'Slide 4',
    name: 'Atelier Fit',
    title: 'Made to Measure Atelier Fit',
    heading: 'Sculpted to Your',
    headingAccent: 'True Measure.',
    description: 'No ready-made sizing or compromises. Our master patternmakers draft an anatomical fit tailored exclusively around your body shape.',
    imageUrl: '',
    imagePosition: '82% 50%',
    bgColor: '#001D00',
    linkUrl: '/custom',
    sortOrder: 4,
  },
]

/* ── FocusPointPicker ─────────────────────────────────────────── */
const IMG_START = 22

function FocusPointPicker({ imageUrl, bgColor, heading, headingAccent, value, onChange, labelStyle }: {
  imageUrl: string; bgColor: string; heading: string; headingAccent: string
  value: string; onChange: (v: string) => void; labelStyle: React.CSSProperties
}) {
  const imageZoneRef = useRef<HTMLDivElement>(null)
  const isDragging = useRef(false)

  function parsePct(v: string): { x: number; y: number } {
    const named: Record<string, number> = { left: 0, center: 50, right: 100, top: 0, bottom: 100 }
    const parts = (v || '82% 50%').trim().split(/\s+/)
    const px = parts[0]?.endsWith('%') ? parseFloat(parts[0]) : (named[parts[0]] ?? 82)
    const py = parts[1]?.endsWith('%') ? parseFloat(parts[1]) : (named[parts[1]] ?? 50)
    return { x: Math.round(px), y: Math.round(py) }
  }

  const { x, y } = parsePct(value)
  const isRightCentric = x >= 70

  // Crosshair position in container space (image zone starts at IMG_START%)
  const chX = IMG_START + (x / 100) * (100 - IMG_START)
  const chY = y

  const onMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault()
    const el = imageZoneRef.current
    if (!el) return
    isDragging.current = true
    const zone = el

    function calc(clientX: number, clientY: number) {
      const rect = zone.getBoundingClientRect()
      const nx = Math.min(100, Math.max(0, Math.round(((clientX - rect.left) / rect.width) * 100)))
      const ny = Math.min(100, Math.max(0, Math.round(((clientY - rect.top) / rect.height) * 100)))
      onChange(`${nx}% ${ny}%`)
    }

    calc(e.clientX, e.clientY)

    function onMove(ev: MouseEvent) { if (isDragging.current) calc(ev.clientX, ev.clientY) }
    function onUp() { isDragging.current = false; window.removeEventListener('mousemove', onMove); window.removeEventListener('mouseup', onUp) }
    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
  }, [onChange])

  return (
    <div style={{ gridColumn: '1 / -1' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.375rem' }}>
        <label style={{ ...labelStyle, marginBottom: 0 }}>Image Focal Point & Right-Centric Alignment</label>
        {isRightCentric ? (
          <span style={{ fontSize: '0.6875rem', color: 'var(--color-success)', background: 'var(--color-success-bg)', padding: '0.15rem 0.5rem', borderRadius: 'var(--radius-full)', fontWeight: 600 }}>
            ✓ Right-Centric (Overlay Safe)
          </span>
        ) : (
          <span style={{ fontSize: '0.6875rem', color: 'var(--color-warning)', background: 'var(--color-warning-bg)', padding: '0.15rem 0.5rem', borderRadius: 'var(--radius-full)', fontWeight: 600 }}>
            ⚠ Center/Left (May overlap text)
          </span>
        )}
      </div>

      <p style={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)', marginBottom: '0.625rem' }}>
        Drag crosshair or choose a quick alignment preset below. For the hero layout, <strong>82% 50%</strong> keeps the subject visible on the right while dark green blends under the text.
      </p>

      {/* Live Preview Box */}
      <div
        onMouseDown={onMouseDown}
        style={{
          position: 'relative', aspectRatio: '16/7', borderRadius: 'var(--radius-md)',
          overflow: 'hidden', border: '2px solid var(--color-border)',
          background: bgColor, userSelect: 'none', cursor: 'crosshair',
        }}
      >
        {/* Image zone — right portion only (same proportion as actual hero) */}
        <div
          ref={imageZoneRef}
          style={{
            position: 'absolute', right: 0, top: 0, bottom: 0,
            width: '78%',
            overflow: 'hidden',
          }}
        >
          <img
            src={imageUrl} alt="" draggable={false}
            style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: `${x}% ${y}%`, pointerEvents: 'none', display: 'block' }}
          />
        </div>

        {/* Gradient matching hero: solid bgColor on left → transparent where image starts */}
        <div style={{
          position: 'absolute', inset: 0, pointerEvents: 'none',
          background: `linear-gradient(to right, ${bgColor} 0%, ${bgColor} 22%, ${bgColor}EE 34%, ${bgColor}99 48%, ${bgColor}33 62%, transparent 76%)`,
        }} />

        {/* Text preview */}
        <div style={{ position: 'absolute', bottom: '0.75rem', left: '1rem', zIndex: 2, pointerEvents: 'none' }}>
          <div style={{ fontSize: '0.5rem', color: 'rgba(255,255,255,0.6)', letterSpacing: '0.12em', textTransform: 'uppercase' }}>HERO PREVIEW</div>
          <div style={{ fontSize: '0.875rem', fontWeight: 700, color: 'white', lineHeight: 1.2, fontFamily: 'serif' }}>{heading || 'Crafted for the'}</div>
          <div style={{ fontSize: '0.875rem', fontStyle: 'italic', color: '#AD9B86', lineHeight: 1.2, fontFamily: 'serif' }}>{headingAccent || 'Royal Presence.'}</div>
        </div>

        {/* Crosshair */}
        <div
          style={{
            position: 'absolute',
            left: `clamp(${IMG_START + 1}%, ${chX}%, calc(100% - 1rem))`,
            top: `clamp(1rem, ${chY}%, calc(100% - 1rem))`,
            transform: 'translate(-50%, -50%)',
            pointerEvents: 'none',
            zIndex: 3,
          }}
        >
          <div style={{ width: '2rem', height: '2rem', borderRadius: '50%', border: '2px solid white', boxShadow: '0 0 0 1px rgba(0,0,0,0.5), inset 0 0 0 1px rgba(0,0,0,0.3)', position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <div style={{ width: '4px', height: '4px', borderRadius: '50%', background: 'white', boxShadow: '0 0 0 1px rgba(0,0,0,0.5)' }} />
          </div>
          <div style={{ position: 'absolute', top: '50%', left: '-8px', width: '6px', height: '1px', background: 'white', transform: 'translateY(-50%)', boxShadow: '0 0 2px rgba(0,0,0,0.5)' }} />
          <div style={{ position: 'absolute', top: '50%', right: '-8px', width: '6px', height: '1px', background: 'white', transform: 'translateY(-50%)', boxShadow: '0 0 2px rgba(0,0,0,0.5)' }} />
          <div style={{ position: 'absolute', left: '50%', top: '-8px', width: '1px', height: '6px', background: 'white', transform: 'translateX(-50%)', boxShadow: '0 0 2px rgba(0,0,0,0.5)' }} />
          <div style={{ position: 'absolute', left: '50%', bottom: '-8px', width: '1px', height: '6px', background: 'white', transform: 'translateX(-50%)', boxShadow: '0 0 2px rgba(0,0,0,0.5)' }} />
        </div>
      </div>

      {/* Alignment Preset Bar */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem', marginTop: '0.5rem' }}>
        <p style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', margin: 0 }}>
          Current Focal Point: <strong>{x}% {y}%</strong>
        </p>
        <div style={{ display: 'flex', gap: '0.375rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => onChange('82% 50%')}
            style={{
              fontSize: '0.6875rem', fontWeight: 600, padding: '0.25rem 0.625rem',
              borderRadius: 'var(--radius-sm)', border: '1px solid var(--color-accent)',
              background: value === '82% 50%' ? 'var(--color-accent)' : 'var(--color-warning-bg)',
              color: value === '82% 50%' ? 'var(--color-text-inverse)' : 'var(--color-warning)', cursor: 'pointer',
            }}
          >
            ✦ Right-Centric (82% 50%)
          </button>
          <button
            type="button"
            onClick={() => onChange('75% 50%')}
            style={{
              fontSize: '0.6875rem', padding: '0.25rem 0.5rem',
              borderRadius: 'var(--radius-sm)', border: '1px solid var(--color-border)',
              background: value === '75% 50%' ? 'var(--color-surface-raised)' : 'white', cursor: 'pointer',
            }}
          >
            Right 75%
          </button>
          <button
            type="button"
            onClick={() => onChange('90% 50%')}
            style={{
              fontSize: '0.6875rem', padding: '0.25rem 0.5rem',
              borderRadius: 'var(--radius-sm)', border: '1px solid var(--color-border)',
              background: value === '90% 50%' ? 'var(--color-surface-raised)' : 'white', cursor: 'pointer',
            }}
          >
            Far Right 90%
          </button>
          <button
            type="button"
            onClick={() => onChange('50% 50%')}
            style={{
              fontSize: '0.6875rem', padding: '0.25rem 0.5rem',
              borderRadius: 'var(--radius-sm)', border: '1px solid var(--color-border)',
              background: value === '50% 50%' ? 'var(--color-surface-raised)' : 'white', cursor: 'pointer',
            }}
          >
            Center 50%
          </button>
        </div>
      </div>
    </div>
  )
}

function ActiveBadge({ active }: { active: boolean }) {
  return <span style={{ display: 'inline-block', padding: '0.2rem 0.5rem', borderRadius: 'var(--radius-full)', fontSize: '0.6875rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', background: active ? 'var(--color-success-bg)' : 'var(--color-surface-raised)', color: active ? 'var(--color-success)' : 'var(--color-text-muted)' }}>{active ? 'Active' : 'Inactive'}</span>
}

const LIMIT = 10

export default function AdminBannersPage() {
  const qc = useQueryClient()
  const [page, setPage] = useState(1)
  const [confirmId, setConfirmId] = useState<string | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [title, setTitle] = useState('')
  const [imageUrl, setImageUrl] = useState('')
  const [heading, setHeading] = useState('')
  const [headingAccent, setHeadingAccent] = useState('')
  const [description, setDescription] = useState('')
  const [linkUrl, setLinkUrl] = useState('')
  const [ctaLabel, setCtaLabel] = useState('')
  const [mobileImageUrl, setMobileImageUrl] = useState('')
  const [linkUrlErr, setLinkUrlErr] = useState('')
  const [bgColor, setBgColor] = useState('#001D00')
  const [imagePosition, setImagePosition] = useState('82% 50%')
  const [position, setPosition] = useState('hero')
  const [sortOrder, setSortOrder] = useState(0)
  const [isActive, setIsActive] = useState(true)
  const [titleErr, setTitleErr] = useState('')
  const [imageUrlErr, setImageUrlErr] = useState('')
  const [formError, setFormError] = useState('')

  const { data, isLoading, isError, error: loadError, refetch } = useQuery({
    queryKey: ['admin', 'banners', page],
    queryFn: () => adminService.banners.getAll(page, LIMIT),
  })

  const banners = data?.items ?? []
  const totalPages = data?.totalPages ?? 1
  const total = data?.total ?? 0
  // The pager is hidden while the list is empty, so the clamp is called here.
  usePageClamp(page, totalPages, total, setPage)

  function resetForm() {
    setShowForm(false)
    setEditingId(null)
    setTitle('')
    setImageUrl('')
    setHeading('')
    setHeadingAccent('')
    setDescription('')
    setLinkUrl('')
    setLinkUrlErr('')
    setCtaLabel('')
    setMobileImageUrl('')
    setBgColor('#001D00')
    setImagePosition('82% 50%')
    setPosition('hero')
    setSortOrder(0)
    setIsActive(true)
    setTitleErr('')
    setImageUrlErr('')
    setFormError('')
  }

  const onSuccess = () => {
    qc.invalidateQueries({ queryKey: ['admin', 'banners'] })
    qc.invalidateQueries({ queryKey: ['banners', 'hero'] })
    resetForm()
  }

  const onError = (err: unknown) => setFormError(getErrorMessage(err))

  function buildPayload() {
    return {
      title,
      imageUrl,
      // null, not undefined, so emptying these on an edit removes the old text
      // from the storefront instead of being read as "unchanged".
      heading: heading || null,
      headingAccent: headingAccent || null,
      description: description || null,
      linkUrl: linkUrl.trim() || null,
      ctaLabel: ctaLabel.trim() || null,
      mobileImageUrl: mobileImageUrl || null,
      bgColor: bgColor || undefined,
      imagePosition: imagePosition || undefined,
      position: position || undefined,
      sortOrder,
      isActive,
    }
  }

  const createMut = useMutation({ mutationFn: () => adminService.banners.create(buildPayload()), onSuccess, onError })
  const updateMut = useMutation({ mutationFn: () => adminService.banners.update(editingId!, buildPayload()), onSuccess, onError })
  const removeMut = useMutation({
    mutationFn: (id: string) => adminService.banners.remove(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'banners'] })
      qc.invalidateQueries({ queryKey: ['banners', 'hero'] })
      setConfirmId(null)
    },
  })

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    let hasErr = false
    if (!title.trim()) { setTitleErr('This field is required.'); hasErr = true } else setTitleErr('')
    if (!imageUrl) { setImageUrlErr('Banner image is required.'); hasErr = true } else setImageUrlErr('')
    // The storefront only follows a site path or an http(s) address; anything
    // else would be dropped there, so it is refused here where it can be fixed.
    const link = linkUrl.trim()
    if (link && !/^\/(?!\/)/.test(link) && !/^https?:\/\//i.test(link)) {
      setLinkUrlErr('Use a site path such as /shop/sherwani, or a full https:// address.'); hasErr = true
    } else setLinkUrlErr('')
    if (hasErr) return
    if (editingId) updateMut.mutate()
    else createMut.mutate()
  }

  function handleEdit(b: Banner) {
    setEditingId(b.id)
    setTitle(b.title)
    setImageUrl(b.imageUrl)
    setHeading(b.heading ?? '')
    setHeadingAccent(b.headingAccent ?? '')
    setDescription(b.description ?? '')
    setLinkUrl(b.linkUrl ?? '')
    setCtaLabel(b.ctaLabel ?? '')
    setMobileImageUrl(b.mobileImageUrl ?? '')
    setBgColor(b.bgColor ?? '#001D00')
    setImagePosition(b.imagePosition ?? '82% 50%')
    setPosition(b.position ?? 'hero')
    setSortOrder(b.sortOrder ?? 0)
    setIsActive(b.isActive)
    setShowForm(true)
  }

  function handleDelete(id: string) {
    setConfirmId(id)
  }

  function applyPreset(preset: typeof ROYAL_HERO_PRESETS[number]) {
    setTitle(preset.title)
    setHeading(preset.heading)
    setHeadingAccent(preset.headingAccent)
    setDescription(preset.description)
    setLinkUrl(preset.linkUrl)
    setCtaLabel('')
    setImageUrl(preset.imageUrl)
    setImagePosition(preset.imagePosition)
    setBgColor(preset.bgColor)
    setPosition('hero')
    setSortOrder(preset.sortOrder)
    setTitleErr('')
    setImageUrlErr('')
  }

  const isPending = createMut.isPending || updateMut.isPending

  useEffect(() => {
    if (!showForm) return
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') resetForm() }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [showForm])

  // Text length equalizer indicators
  const headingLen = heading.length
  const headingBalanced = headingLen >= 12 && headingLen <= 18

  const accentLen = headingAccent.length
  const accentBalanced = accentLen >= 14 && accentLen <= 19

  const descLen = description.length
  const descBalanced = descLen >= 125 && descLen <= 145

  return (
    <div className="admin-page">
      <div className="admin-page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontFamily: 'var(--font-heading)', fontSize: '1.75rem', fontWeight: 400, color: 'var(--color-text)', margin: 0 }}>Hero Banners</h1>
          <p style={{ margin: '0.25rem 0 0', fontSize: '0.875rem', color: 'var(--color-text-secondary)' }}>
            Manage hero slides with right-centric imagery and equal-length text lines.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
          <button style={btnPrimary} onClick={() => { resetForm(); setShowForm(true) }}>+ Add New Banner</button>
        </div>
      </div>

      <ConfirmModal
        isOpen={!!confirmId}
        title="Delete Banner"
        message="Are you sure you want to delete this banner? This action cannot be undone."
        isPending={removeMut.isPending}
        error={removeMut.isError ? getErrorMessage(removeMut.error) : undefined}
        onConfirm={() => removeMut.mutate(confirmId!)}
        onCancel={() => { setConfirmId(null); removeMut.reset() }}/>

      {showForm && (
        <div style={overlayStyle} onClick={resetForm}>
          <div style={modalStyle} onClick={e => e.stopPropagation()}>
            <div style={modalHeaderStyle}>
              <div>
                <span style={{ fontWeight: 700, fontSize: '1.05rem', color: 'var(--color-text)' }}>{editingId ? 'Edit Hero Banner' : 'New Hero Banner'}</span>
                <span style={{ display: 'block', fontSize: '0.75rem', color: 'var(--color-text-secondary)', marginTop: '0.125rem' }}>
                  Right-centric framing keeps the subject visible against the dark green gradient overlay
                </span>
              </div>
              <button type="button" onClick={resetForm} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '1.5rem', lineHeight: 1, color: 'var(--color-text-secondary)', padding: '0.25rem 0.5rem' }}>×</button>
            </div>

            <form onSubmit={handleSubmit} noValidate style={{ padding: '1.5rem' }}>
              {/* Quick Presets Box */}
              <div style={{ background: 'var(--color-surface-raised)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)', padding: '0.875rem', marginBottom: '1.25rem' }}>
                <div style={{ fontSize: '0.75rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--color-text-secondary)', marginBottom: '0.5rem' }}>
                  ✦ Quick Presets (Right-Centric & Balanced Text)
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(135px, 1fr))', gap: '0.5rem' }}>
                  {ROYAL_HERO_PRESETS.map(preset => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => applyPreset(preset)}
                      style={{
                        padding: '0.5rem',
                        border: '1px solid var(--color-border)',
                        borderRadius: 'var(--radius-sm)',
                        background: 'white',
                        textAlign: 'left',
                        cursor: 'pointer',
                        transition: 'border-color 0.15s, box-shadow 0.15s',
                      }}
                      onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--color-accent)'; e.currentTarget.style.boxShadow = '0 2px 6px rgba(0,0,0,0.06)' }}
                      onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--color-border)'; e.currentTarget.style.boxShadow = 'none' }}
                    >
                      <div style={{ fontSize: '0.6875rem', color: 'var(--color-accent)', fontWeight: 700 }}>{preset.badge}</div>
                      <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--color-text)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{preset.name}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Text Equalizer Guide Alert */}
              <div style={{ background: 'var(--color-success-bg)', border: '1px solid var(--color-success-border)', borderRadius: 'var(--radius-md)', padding: '0.625rem 0.875rem', marginBottom: '1.25rem', fontSize: '0.8125rem', color: 'var(--color-success)', display: 'flex', gap: '0.5rem', alignItems: 'flex-start' }}>
                <span style={{ fontSize: '1rem', lineHeight: 1 }}>📐</span>
                <div>
                  <strong>Text Equalizer Guide:</strong> Keep lengths equal across all hero slides so the slider doesn't jump.
                  <div style={{ color: 'var(--color-success)', marginTop: '0.15rem', fontSize: '0.75rem' }}>
                    Standard Rhythm: Heading (~15c) · Accent (~16c) · Description (~135c)
                  </div>
                </div>
              </div>

              <div className="admin-form-grid">
                <div style={{ gridColumn: '1 / -1' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '0.375rem' }}>
                    <label style={{ ...labelStyle, marginBottom: 0 }}>Small Eyebrow Label <span style={{ color: 'var(--color-error)', marginLeft: '0.2rem' }}>*</span></label>
                    <span style={{ fontSize: '0.75rem', color: title.length > 40 ? 'var(--color-error)' : 'var(--color-text-muted)' }}>{title.length}/50</span>
                  </div>
                  <input style={inputStyle} value={title} maxLength={50} onChange={e => { setTitle(capInput(e, 'words')); setTitleErr('') }} placeholder="Imperial Sherwani Collection" />
                  {titleErr && <p style={{ color: 'var(--color-error)', fontSize: '0.75rem', marginTop: '0.25rem', marginBottom: 0 }}>{titleErr}</p>}
                </div>

                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '0.375rem' }}>
                    <label style={{ ...labelStyle, marginBottom: 0 }}>
                      Heading Line 1
                      {headingBalanced && <span style={{ marginLeft: '0.375rem', fontSize: '0.6875rem', color: 'var(--color-success)', fontWeight: 600 }}>✓ Equal</span>}
                    </label>
                    <span style={{ fontSize: '0.75rem', color: headingBalanced ? 'var(--color-success)' : 'var(--color-text-muted)' }}>
                      {headingLen} / ~15 chars
                    </span>
                  </div>
                  <input style={inputStyle} value={heading} maxLength={60} onChange={e => setHeading(capInput(e, 'words'))} placeholder="Crafted for the" />
                </div>

                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '0.375rem' }}>
                    <label style={{ ...labelStyle, marginBottom: 0 }}>
                      Heading Accent <span style={{ color: 'var(--color-accent)', fontStyle: 'italic', fontWeight: 400 }}>(italic)</span>
                      {accentBalanced && <span style={{ marginLeft: '0.375rem', fontSize: '0.6875rem', color: 'var(--color-success)', fontWeight: 600 }}>✓ Equal</span>}
                    </label>
                    <span style={{ fontSize: '0.75rem', color: accentBalanced ? 'var(--color-success)' : 'var(--color-text-muted)' }}>
                      {accentLen} / ~16 chars
                    </span>
                  </div>
                  <input style={inputStyle} value={headingAccent} maxLength={40} onChange={e => setHeadingAccent(capInput(e, 'words'))} placeholder="Royal Presence." />
                </div>

                <div style={{ gridColumn: '1 / -1' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '0.375rem' }}>
                    <label style={{ ...labelStyle, marginBottom: 0 }}>
                      Description Copy
                      {descBalanced && <span style={{ marginLeft: '0.375rem', fontSize: '0.6875rem', color: 'var(--color-success)', fontWeight: 600 }}>✓ Equal Length</span>}
                    </label>
                    <span style={{ fontSize: '0.75rem', color: descBalanced ? 'var(--color-success)' : 'var(--color-text-muted)' }}>
                      {descLen} / ~135 chars
                    </span>
                  </div>
                  <textarea
                    style={{ ...inputStyle, resize: 'vertical' as const }}
                    rows={3}
                    value={description}
                    maxLength={200}
                    onChange={e => setDescription(capInput(e, 'first'))}
                    placeholder="Bespoke imperial couture tailored to your exact measurements. Experience hand-embroidered zardozi and raw silks for historic occasions."
                  />
                </div>

                <div style={{ gridColumn: '1 / -1' }}>
                  <label style={labelStyle} htmlFor="banner-cta">Button Text</label>
                  <input id="banner-cta" style={inputStyle} value={ctaLabel} maxLength={40} onChange={e => setCtaLabel(capInput(e, 'words'))} placeholder="Explore" />
                  <p style={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)', marginTop: '0.25rem', marginBottom: 0 }}>
                    Shown on the button when the slide has a link. Empty = "Explore".
                  </p>
                </div>

                <div style={{ gridColumn: '1 / -1' }}>
                  <label style={labelStyle} htmlFor="banner-link">Button Link</label>
                  <input id="banner-link" style={inputStyle} value={linkUrl} maxLength={500} onChange={e => { setLinkUrl(e.target.value); setLinkUrlErr('') }} placeholder="/shop/sherwani" />
                  {linkUrlErr ? (
                    <p style={{ color: 'var(--color-error)', fontSize: '0.75rem', marginTop: '0.25rem', marginBottom: 0 }}>{linkUrlErr}</p>
                  ) : (
                    <p style={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)', marginTop: '0.25rem', marginBottom: 0 }}>
                      Where the slide's button goes, e.g. /shop/sherwani, /shop/all or /custom. Leave empty for a slide with no button.
                    </p>
                  )}
                </div>

                <div style={{ gridColumn: '1 / -1' }}>
                  <ImageUploadInput value={imageUrl} onChange={v => { setImageUrl(v); if (v) setImageUrlErr('') }} label="Banner Image (16:9 Right-Centric)" required aspectRatio="16/9" />
                  {imageUrlErr && <p style={{ color: 'var(--color-error)', fontSize: '0.75rem', marginTop: '0.25rem', marginBottom: 0 }}>{imageUrlErr}</p>}
                </div>

                <div style={{ gridColumn: '1 / -1' }}>
                  <ImageUploadInput value={mobileImageUrl} onChange={setMobileImageUrl} label="Phone Image (4:5 portrait, optional)" aspectRatio="4/5" />
                  <p style={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)', marginTop: '0.25rem', marginBottom: 0 }}>
                    A phone shows about a third of a 16:9 image. Upload a portrait crop to choose what it keeps; without one, the main image and its focal point are used.
                  </p>
                </div>

                {/* FocusPointPicker — right-centric focal selector & hero live preview */}
                {imageUrl && (
                  <FocusPointPicker
                    imageUrl={imageUrl}
                    bgColor={bgColor}
                    heading={heading}
                    headingAccent={headingAccent}
                    value={imagePosition}
                    onChange={setImagePosition}
                    labelStyle={labelStyle}
                  />
                )}

                <div>
                  <label style={labelStyle}>Position</label>
                  <select style={inputStyle} value={position} onChange={e => setPosition(e.target.value)}>
                    <option value="hero">Hero (Main Slider)</option>
                    {/* Kept so older banners still edit cleanly; the storefront
                        only draws hero banners today. */}
                    <option value="sidebar">Sidebar (not shown on the storefront)</option>
                    <option value="popup">Popup (not shown on the storefront)</option>
                  </select>
                </div>

                <div>
                  <label style={labelStyle}>Background / Overlay Color</label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.625rem' }}>
                    <input
                      type="color"
                      value={bgColor}
                      onChange={e => setBgColor(e.target.value)}
                      style={{ width: '2.75rem', height: '2.5rem', padding: '0.125rem', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)', cursor: 'pointer', background: 'white' }}
                    />
                    <input
                      style={{ ...inputStyle, flex: 1 }}
                      value={bgColor}
                      onChange={e => setBgColor(e.target.value)}
                      placeholder="#001D00"
                      maxLength={20}
                    />
                  </div>
                  <p style={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)', marginTop: '0.25rem' }}>Default: #001D00 (Rivaayat Deep Emerald)</p>
                </div>

                <div>
                  <label style={labelStyle}>Sort Order</label>
                  <input style={inputStyle} type="number" min="0" value={sortOrder} onChange={e => setSortOrder(Number(e.target.value))} />
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', paddingTop: '1.375rem' }}>
                  <input type="checkbox" id="banner-active" checked={isActive} onChange={e => setIsActive(e.target.checked)} style={{ width: 16, height: 16, cursor: 'pointer' }} />
                  <label htmlFor="banner-active" style={{ ...labelStyle, margin: 0, cursor: 'pointer' }}>Is Active</label>
                </div>
              </div>

              {formError && (
                <p style={{ color: 'var(--color-error)', fontSize: '0.875rem', marginTop: '1rem', marginBottom: 0, padding: '0.625rem 0.75rem', background: 'var(--color-error-bg)', borderRadius: 'var(--radius-md)' }}>
                  {formError}
                </p>
              )}

              <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1.5rem' }}>
                <button type="submit" style={btnPrimary} disabled={isPending}>{isPending ? 'Saving...' : 'Save Banner'}</button>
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
          <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--color-text-secondary)' }}>Loading banners...</div>
        ) : banners.length === 0 ? (
          <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--color-text-secondary)' }}>No banners found.</div>
        ) : (
          <>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr>
                    <th style={thStyle}>Preview</th>
                    <th style={thStyle}>Title & Balanced Copy</th>
                    <th style={thStyle}>Position</th>
                    <th style={thStyle}>Focal Point</th>
                    <th style={thStyle}>Sort</th>
                    <th style={thStyle}>Status</th>
                    <th style={thStyle}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {banners.map(b => {
                    const pos = b.imagePosition ?? '82% 50%'
                    const isRight = parseInt(pos) >= 70
                    return (
                      <tr key={b.id}>
                        <td style={tdStyle}>
                          {b.imageUrl && (
                            <div style={{ width: 96, height: 54, borderRadius: 4, overflow: 'hidden', background: b.bgColor ?? '#001D00', position: 'relative' }}>
                              <img
                                src={b.imageUrl}
                                alt={b.title}
                                style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: pos, display: 'block' }}
                                onError={e => { (e.currentTarget as HTMLImageElement).style.display = 'none' }}
                              />
                            </div>
                          )}
                        </td>
                        <td style={tdStyle}>
                          <div style={{ fontWeight: 600, color: 'var(--color-text)' }}>{b.title}</div>
                          {b.heading && (
                            <div style={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)', marginTop: '0.2rem' }}>
                              <span>{b.heading}</span> <span style={{ fontStyle: 'italic', color: 'var(--color-accent)' }}>{b.headingAccent}</span>
                              <span style={{ marginLeft: '0.5rem', fontSize: '0.6875rem', color: 'var(--color-text-muted)' }}>
                                ({(b.heading?.length || 0) + (b.headingAccent?.length || 0)}c)
                              </span>
                            </div>
                          )}
                          {b.description && (
                            <div style={{ fontSize: '0.6875rem', color: 'var(--color-text-muted)', marginTop: '0.125rem', maxWidth: '280px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              {b.description} ({b.description.length}c)
                            </div>
                          )}
                        </td>
                        <td style={{ ...tdStyle, color: 'var(--color-text-secondary)' }}>{b.position ?? 'hero'}</td>
                        <td style={tdStyle}>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                            <code style={{ fontSize: '0.75rem', color: 'var(--color-text)' }}>{pos}</code>
                            {isRight ? (
                              <span style={{ fontSize: '0.625rem', color: 'var(--color-success)', background: 'var(--color-success-bg)', padding: '0.1rem 0.35rem', borderRadius: 4, fontWeight: 600, width: 'fit-content' }}>
                                Right-Centric
                              </span>
                            ) : (
                              <span style={{ fontSize: '0.625rem', color: 'var(--color-warning)', background: 'var(--color-warning-bg)', padding: '0.1rem 0.35rem', borderRadius: 4, fontWeight: 600, width: 'fit-content' }}>
                                Center/Left
                              </span>
                            )}
                          </div>
                        </td>
                        <td style={{ ...tdStyle, color: 'var(--color-text-secondary)' }}>{b.sortOrder}</td>
                        <td style={tdStyle}><ActiveBadge active={b.isActive} /></td>
                        <td style={tdStyle}>
                          <div style={{ display: 'flex', gap: '0.5rem' }}>
                            <button style={{ ...btnSecondary, padding: '0.375rem 0.75rem', fontSize: '0.8125rem' }} onClick={() => handleEdit(b)}>Edit</button>
                            <button style={btnDanger} onClick={() => handleDelete(b.id)}>Delete</button>
                          </div>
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
