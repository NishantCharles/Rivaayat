import { useState, useEffect, useRef } from 'react'
import { Link, useParams, useNavigate, useLocation } from 'react-router'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { adminService } from '@/services/admin.service'
import type { Category, Tag } from '@/services/admin.service'
import { api } from '@/lib/axios'
import type { MeasurementParameter, ProductVariant } from '@/types/api.types'
import ConfirmModal from '@/components/admin/ConfirmModal'
import SearchableSelect from '@/components/admin/SearchableSelect'
import AiImageStudio from './AiImageStudio'
import { getErrorMessage } from '@/lib/error'
import { btnType, labelType } from '@/lib/ui'
import { capInput, capText } from '@/lib/capitalize'

const inputStyle = { width: '100%', padding: '0.625rem 0.75rem', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)', fontSize: '0.9375rem', outline: 'none', fontFamily: 'var(--font-body)', boxSizing: 'border-box' as const, background: 'white' }
const labelStyle = { fontSize: '0.8125rem', fontWeight: 600 as const, color: 'var(--color-text)', marginBottom: '0.375rem', display: 'block' as const, ...labelType }
const cardStyle = { background: 'white', padding: '1.5rem', borderRadius: 'var(--radius-lg)', boxShadow: 'var(--shadow-sm)', marginBottom: '1.5rem' }
const btnPrimary = { background: 'var(--color-primary)', color: 'white', padding: '0.625rem 1.25rem', borderRadius: 'var(--radius-md)', fontWeight: 600 as const, border: 'none', cursor: 'pointer', fontSize: '0.9375rem', fontFamily: 'var(--font-body)', ...btnType }
const btnSecondary = { background: 'transparent', color: 'var(--color-text)', padding: '0.625rem 1.25rem', borderRadius: 'var(--radius-md)', fontWeight: 600 as const, border: '1px solid var(--color-border)', cursor: 'pointer', fontSize: '0.9375rem', fontFamily: 'var(--font-body)', ...btnType }
const btnSmall = { padding: '0.375rem 0.75rem', borderRadius: 'var(--radius-md)', fontWeight: 600 as const, border: 'none', cursor: 'pointer', fontSize: '0.8125rem', fontFamily: 'var(--font-body)', ...btnType }
const btnQuiet = { ...btnSmall, background: 'var(--color-surface-raised)', color: 'var(--color-text)', border: '1px solid var(--color-border)' }
const errorText = { color: 'var(--color-error)', fontSize: '0.75rem', marginTop: '0.25rem', marginBottom: 0 }
const hintText = { fontSize: '0.75rem', color: 'var(--color-text-secondary)', margin: '0.25rem 0 0' }
const cardTitle = { fontFamily: 'var(--font-heading)', fontSize: '1.125rem', fontWeight: 400, color: 'var(--color-text)', margin: 0 }
const td = { padding: '0.625rem 0.75rem', borderBottom: '1px solid var(--color-border)', fontSize: '0.875rem', verticalAlign: 'middle' as const }
const th = { padding: '0.5rem 0.75rem', background: 'var(--color-surface-raised)', textAlign: 'left' as const, fontSize: '0.6875rem', fontWeight: 500, textTransform: 'uppercase' as const, letterSpacing: 'var(--tracking-label)', color: 'var(--color-text-muted)', whiteSpace: 'nowrap' as const }

/* Offered as one-click additions to the measurement form. The storefront
   recognises these names (data/measurements.ts) and gives each its how-to
   line and sane range; any other name still works as a plain field. */
const COMMON_MEASUREMENTS = [
  'Chest', 'Waist', 'Hip', 'Shoulder', 'Sleeve length', 'Neck', 'Bicep', 'Wrist',
  'Kurta length', 'Sherwani length', 'Waistcoat length', 'Trouser length', 'Thigh', 'Inseam',
]

const TAG_TYPE_LABEL: Record<string, string> = {
  occasion: 'Occasion', fabric: 'Fabric', colour: 'Colour', style: 'Style', other: 'Other',
}

function Field({ label, children, required }: { label: string; children: React.ReactNode; required?: boolean }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column' }}>
      <label style={labelStyle}>
        {label}{required && <span style={{ color: 'var(--color-error)', marginLeft: '0.2rem' }}>*</span>}
      </label>
      {children}
    </div>
  )
}

/* "Sherwani › Wedding" for a sub-category, so two children with the same name
   under different parents can be told apart in the picker. */
function categoryOptions(all: Category[], currentId: string) {
  const byId = new Map(all.map(c => [c.id, c]))
  const path = (c: Category) => {
    const names = [c.name]
    let at = c.parentId ? byId.get(c.parentId) : undefined
    for (let hops = 0; at && hops < all.length; hops++) {
      names.unshift(at.name)
      at = at.parentId ? byId.get(at.parentId) : undefined
    }
    return names.join(' › ')
  }
  return all
    // An inactive category is offered only when the product already sits in
    // it — otherwise the picker would show blank and saving would move it.
    .filter(c => c.isActive || c.id === currentId)
    .map(c => ({ value: c.id, label: c.isActive ? path(c) : `${path(c)} (inactive)` }))
    .sort((a, b) => a.label.localeCompare(b.label))
}

const variantSnapshot = (...fields: string[]) => JSON.stringify(fields)

export default function AdminProductFormPage() {
  const { id } = useParams<{ id: string }>()
  const isEdit = Boolean(id)
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [basePrice, setBasePrice] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [tagIds, setTagIds] = useState<string[]>([])
  const [allowsCustomStitching, setAllowsCustomStitching] = useState(false)
  const [howToMeasureVideoUrl, setHowToMeasureVideoUrl] = useState('')
  const [gstRateOverride, setGstRateOverride] = useState('')
  const [allowsStandardSizing, setAllowsStandardSizing] = useState(true)
  const [isSale, setIsSale] = useState(false)
  const [status, setStatus] = useState<'draft' | 'published' | 'archived'>('draft')
  const [nameErr, setNameErr] = useState('')
  const [basePriceErr, setBasePriceErr] = useState('')

  const [confirmVariantId, setConfirmVariantId] = useState<string | null>(null)
  const [confirmImageId, setConfirmImageId] = useState<string | null>(null)
  const [showVariantForm, setShowVariantForm] = useState(false)
  const [editingVariantId, setEditingVariantId] = useState<string | null>(null)
  const [vSize, setVSize] = useState('')
  const [vColor, setVColor] = useState('')
  const [vFabric, setVFabric] = useState('')
  const [vSku, setVSku] = useState('')
  const [vPrice, setVPrice] = useState('')
  const [vStock, setVStock] = useState('0')
  const [variantError, setVariantError] = useState('')
  // The variant form's values when it was opened, to tell unsaved edits apart.
  const [variantBaseline, setVariantBaseline] = useState(() => variantSnapshot('', '', '', '', '', '0'))
  const [saveBlocked, setSaveBlocked] = useState(false)
  const location = useLocation()
  const [imageError, setImageError] = useState(
    (location.state as { imageNotice?: string } | null)?.imageNotice ?? '',
  )

  const initialized = useRef(false)

  const { data: product } = useQuery({
    queryKey: ['admin', 'product', id],
    queryFn: () => adminService.products.getOne(id!),
    enabled: isEdit,
    staleTime: Infinity,
  })

  const { data: categoriesData } = useQuery({
    queryKey: ['admin', 'categories', 'all'],
    queryFn: () => adminService.categories.listAll(),
  })

  const { data: allTags = [] } = useQuery({
    queryKey: ['admin', 'tags'],
    queryFn: () => adminService.tags.getAll(),
  })

  useEffect(() => {
    if (!product || initialized.current) return
    initialized.current = true
    setName(product.name)
    setDescription(product.description ?? '')
    setBasePrice(String(product.basePrice))
    setCategoryId(product.categoryId ?? '')
    setTagIds((product.tags ?? []).map(t => t.id))
    setAllowsCustomStitching(product.allowsCustomStitching ?? false)
    setHowToMeasureVideoUrl(product.howToMeasureVideoUrl ?? '')
    setGstRateOverride(product.gstRateOverride == null ? '' : String(Number(product.gstRateOverride)))
    setAllowsStandardSizing(product.allowsStandardSizing ?? true)
    setIsSale(product.isSale ?? false)
    setStatus(product.status ?? 'draft')
  }, [product])

  const saveMutation = useMutation({
    mutationFn: () => {
      const payload = {
        name: name.trim(),
        // ⚠️ On edit a blank field is sent as null, not left out: an omitted
        // field is "unchanged" on a PATCH, so clearing the description or the
        // category would otherwise silently keep the old value.
        description: description.trim() || (isEdit ? null : undefined),
        basePrice: parseFloat(basePrice),
        categoryId: categoryId || (isEdit ? null : undefined),
        // The whole set every time — the API replaces it, so removing a tag is
        // simply leaving it out.
        tagIds,
        allowsCustomStitching,
        // ⚠️ Always sent, empty string included. `undefined` would be omitted
        // from the PATCH body and read as "unchanged" — an admin clearing the
        // field would find the old URL still there. The DTO accepts '' (it is
        // @IsString, not @IsUrl), and '' is what clears it.
        howToMeasureVideoUrl: howToMeasureVideoUrl.trim(),
        // ⚠️ '' -> null, NOT 0. Blank means "use the price slab"; 0 means
        // genuinely exempt. Sending 0 for a blank field would zero-rate the
        // product and quietly stop collecting GST on it.
        gstRateOverride: gstRateOverride.trim() === '' ? null : Number(gstRateOverride),
        allowsStandardSizing,
        isSale,
        status,
      }
      return isEdit ? adminService.products.update(id!, payload) : adminService.products.create(payload)
    },
    onSuccess: async (data) => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'products'] })
      if (isEdit) {
        queryClient.invalidateQueries({ queryKey: ['admin', 'product', id] })
        navigate('/admin/products')
        return
      }
      // Attach any images uploaded during create mode.
      // ⚠️ One failure must not stop us leaving this screen: the product already
      // exists, and staying on "Add Product" made the next click create a
      // duplicate. Failures are reported on the edit screen instead.
      let failed = 0
      for (const url of pendingImages) {
        try {
          await api.post(`/products/${data.id}/images`, { url, source: 'uploaded' })
        } catch {
          failed++
        }
      }
      setPendingImages([])
      // Straight on to the edit screen: variants and the measurement form can
      // only be added once the product exists, so the list would be a detour.
      navigate(`/admin/products/${data.id}/edit`, {
        replace: true,
        state: failed ? { imageNotice: `${failed} image${failed === 1 ? '' : 's'} could not be attached — please upload ${failed === 1 ? 'it' : 'them'} again.` } : undefined,
      })
    },
  })

  const refreshProduct = () => queryClient.invalidateQueries({ queryKey: ['admin', 'product', id] })

  const variantAddMutation = useMutation({
    mutationFn: (data: Record<string, unknown>) => adminService.products.addVariant(id!, data),
    onSuccess: () => { refreshProduct(); resetVariantForm() },
    onError: (err) => setVariantError(getErrorMessage(err)),
  })

  const variantUpdateMutation = useMutation({
    mutationFn: ({ variantId, data }: { variantId: string; data: Record<string, unknown> }) =>
      adminService.products.updateVariant(id!, variantId, data),
    onSuccess: () => { refreshProduct(); resetVariantForm() },
    onError: (err) => setVariantError(getErrorMessage(err)),
  })

  /* Hide/show without touching the form, so it never resets an open edit. */
  const variantActiveMutation = useMutation({
    mutationFn: ({ variantId, isActive }: { variantId: string; isActive: boolean }) =>
      adminService.products.updateVariant(id!, variantId, { isActive }),
    onSuccess: () => refreshProduct(),
    onError: (err) => setVariantError(getErrorMessage(err)),
  })

  const variantDeleteMutation = useMutation({
    mutationFn: (variantId: string) => adminService.products.removeVariant(id!, variantId),
    onSuccess: () => { refreshProduct(); setConfirmVariantId(null) },
    onError: (err) => { setVariantError(getErrorMessage(err)); setConfirmVariantId(null) },
  })

  /**
   * ⚠️ Read from `/images/all`, not from `product.images`.
   * `GET /products/:id` is a public endpoint and now returns **selected images
   * only** (FR-11.4) — using it here would hide the very images an admin has to
   * select, and unselecting one would make it vanish from this screen.
   */
  const { data: allImages = [] } = useQuery({
    queryKey: ['admin', 'product-images', id],
    queryFn: () => adminService.products.allImages(id!),
    enabled: isEdit && !!id,
  })
  const uploadedImages = allImages.filter((img) => img.source !== 'ai_generated')

  // FR-2.3 — a photo can say which variant colour it shows, so the storefront
  // gallery follows the colour a customer picks. Offered from the colours the
  // variants actually carry (hidden ones too: their photos can be prepared first).
  const imageColourMutation = useMutation({
    mutationFn: ({ imageId, colour }: { imageId: string; colour: string | null }) =>
      adminService.products.updateImage(id!, imageId, { colour }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'product-images', id] })
      refreshProduct()
    },
    onError: (err) => setImageError(getErrorMessage(err)),
  })

  const imageSelectMutation = useMutation({
    mutationFn: ({ imageId, isSelected }: { imageId: string; isSelected: boolean }) =>
      adminService.products.updateImage(id!, imageId, { isSelected }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'product-images', id] })
      refreshProduct()
    },
    onError: (err) => setImageError(getErrorMessage(err)),
  })

  const [imageUploading, setImageUploading] = useState(false)
  const [pendingImages, setPendingImages] = useState<string[]>([])

  const imageDeleteMutation = useMutation({
    mutationFn: (imageId: string) => adminService.products.removeImage(id!, imageId),
    onSuccess: () => {
      // The grid renders from the all-images query, so invalidating the
      // product alone would leave the deleted thumbnail on screen.
      queryClient.invalidateQueries({ queryKey: ['admin', 'product-images', id] })
      refreshProduct()
      setConfirmImageId(null)
    },
    onError: (err) => { setImageError(getErrorMessage(err)); setConfirmImageId(null) },
  })

  function resetVariantForm() {
    setShowVariantForm(false)
    setEditingVariantId(null)
    setVSize('')
    setVColor('')
    setVFabric('')
    setVSku('')
    setVPrice('')
    setVStock('0')
    setVariantError('')
    setVariantBaseline(variantSnapshot('', '', '', '', '', '0'))
  }

  function handleEditVariant(v: ProductVariant) {
    setEditingVariantId(v.id)
    setVSize(v.size ?? '')
    setVColor(v.colour ?? '')
    setVFabric(v.fabric ?? '')
    setVSku(v.sku ?? '')
    setVPrice(v.price)
    setVStock(String(v.stockQty))
    setVariantError('')
    setVariantBaseline(variantSnapshot(v.size ?? '', v.colour ?? '', v.fabric ?? '', v.sku ?? '', v.price, String(v.stockQty)))
    setShowVariantForm(true)
  }

  // ⚠️ A variant (its stock included) is saved only by "Save Variant".
  // "Save Changes" saves the product and leaves the page, so a stock typed into
  // an open variant form was silently thrown away — the storefront kept the
  // old stock. The page save now stops while that form holds unsaved edits.
  const variantDirty = showVariantForm && variantSnapshot(vSize, vColor, vFabric, vSku, vPrice, vStock) !== variantBaseline

  function handleSaveVariant() {
    const price = parseFloat(vPrice)
    const stock = Number(vStock || 0)
    // One variant is one size; "S, M, L" became a single size on the storefront.
    if (/[,;|]/.test(vSize)) { setVariantError('Enter one size per variant. For S, M and L, add three variants.'); return }
    if (!vSku.trim()) { setVariantError('SKU is required.'); return }
    if (!vPrice || isNaN(price) || price <= 0) { setVariantError('Enter a price greater than 0.'); return }
    if (!Number.isInteger(stock) || stock < 0) { setVariantError('Stock must be a whole number, 0 or more.'); return }
    setVariantError('')
    const data = {
      // Blank becomes undefined on create; on edit '' is sent so a cleared
      // size or colour really clears rather than keeping the old value.
      size: vSize.trim() || (editingVariantId ? '' : undefined),
      colour: vColor.trim() || (editingVariantId ? '' : undefined),
      fabric: vFabric.trim() || (editingVariantId ? '' : undefined),
      sku: vSku.trim(),
      price,
      stockQty: stock,
    }
    if (editingVariantId) {
      variantUpdateMutation.mutate({ variantId: editingVariantId, data })
    } else {
      variantAddMutation.mutate(data)
    }
  }

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setImageUploading(true)
    setImageError('')
    try {
      const url = await adminService.upload.image(file)
      if (isEdit && id) {
        await api.post(`/products/${id}/images`, { url, source: 'uploaded' })
        queryClient.invalidateQueries({ queryKey: ['admin', 'product-images', id] })
        refreshProduct()
      } else {
        setPendingImages(prev => [...prev, url])
      }
    } catch (err) {
      setImageError(getErrorMessage(err))
    } finally {
      setImageUploading(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  const variantPending = variantAddMutation.isPending || variantUpdateMutation.isPending

  function handleSave() {
    setSaveBlocked(false)
    if (variantDirty) {
      setSaveBlocked(true)
      setVariantError('Not saved yet — click Save Variant to keep these changes, or Cancel to drop them.')
      return
    }
    let hasErr = false
    if (!name.trim()) { setNameErr('This field is required.'); hasErr = true } else setNameErr('')
    const parsedPrice = parseFloat(basePrice)
    if (!basePrice.trim() || isNaN(parsedPrice) || parsedPrice <= 0) {
      setBasePriceErr('Enter a valid price greater than 0.')
      hasErr = true
    } else setBasePriceErr('')
    if (hasErr) return
    saveMutation.mutate()
  }

  const categories = categoryOptions(categoriesData?.items ?? [], categoryId)
  const variants = product?.variants ?? []
  const offPriceVariants = variants.filter(v => v.isActive !== false && parseFloat(v.price) !== parseFloat(String(product?.basePrice))).length
  const variantColours = [...new Map(
    variants.map(v => v.colour?.trim()).filter((c): c is string => !!c).map(c => [c.toLowerCase(), c] as const),
  ).values()]

  return (
    <div style={{ fontFamily: 'var(--font-body)', minHeight: '100vh', background: 'var(--color-background)' }}>
      <ConfirmModal
        isOpen={!!confirmVariantId}
        title="Delete Variant"
        message="Delete this variant? Past orders keep their record. To stop selling it but keep it, use Hide instead."
        isPending={variantDeleteMutation.isPending}
        onConfirm={() => variantDeleteMutation.mutate(confirmVariantId!)}
        onCancel={() => setConfirmVariantId(null)}
      />
      <ConfirmModal
        isOpen={!!confirmImageId}
        title="Remove Image"
        message="Are you sure you want to remove this image?"
        confirmLabel="Remove"
        isPending={imageDeleteMutation.isPending}
        onConfirm={() => imageDeleteMutation.mutate(confirmImageId!)}
        onCancel={() => setConfirmImageId(null)}
      />

      <div className="admin-page">
        <div style={{ marginBottom: '1.25rem' }}>
          <Link to="/admin/products" style={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)', textDecoration: 'none' }}>
            Products
          </Link>
          <span style={{ margin: '0 0.5rem', color: 'var(--color-text-secondary)' }}>/</span>
          <span style={{ fontSize: '0.875rem', color: 'var(--color-text)' }}>
            {isEdit ? 'Edit' : 'Add'}
          </span>
        </div>

        <h1 style={{ fontFamily: 'var(--font-heading)', fontSize: '1.75rem', fontWeight: 400, color: 'var(--color-text)', marginBottom: '1.5rem' }}>
          {isEdit ? `Edit Product: ${product?.name ?? ''}` : 'Add Product'}
        </h1>

        <div className="admin-content-split">
          <div>
            <div style={cardStyle}>
              <h2 style={{ ...cardTitle, marginBottom: '1.25rem' }}>Basic Information</h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                <Field label="Name" required>
                  <input
                    style={inputStyle}
                    value={name}
                    maxLength={255}
                    onChange={e => { setName(capInput(e, 'words')); setNameErr('') }}
                    placeholder="Product name"
                  />
                  {nameErr && <p style={errorText}>{nameErr}</p>}
                </Field>
                <Field label="Description">
                  <textarea
                    style={{ ...inputStyle, minHeight: '100px', resize: 'vertical' }}
                    value={description}
                    onChange={e => setDescription(capInput(e, 'first'))}
                    placeholder="Product description"
                  />
                </Field>
                <Field label="Base Price (₹)" required>
                  <input
                    style={inputStyle}
                    type="number"
                    min="0"
                    step="0.01"
                    value={basePrice}
                    onChange={e => { setBasePrice(e.target.value); setBasePriceErr('') }}
                    onFocus={e => e.currentTarget.select()}
                    placeholder="0.00"
                  />
                  {basePriceErr && <p style={errorText}>{basePriceErr}</p>}
                  <p style={hintText}>
                    The price shown on the product card and used by the storefront's price filter. Changing it also moves
                    the variants still at the old base price; a variant priced differently keeps its own price.
                  </p>
                </Field>
              </div>
            </div>

            <div style={cardStyle}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem', gap: '1rem', flexWrap: 'wrap' }}>
                <h2 style={cardTitle}>Variants</h2>
                {isEdit ? (
                  <button style={btnPrimary} onClick={() => { resetVariantForm(); setShowVariantForm(true) }}>
                    Add Variant
                  </button>
                ) : (
                  <span style={{ fontSize: '0.8125rem', color: 'var(--color-text-secondary)' }}>Save product first</span>
                )}
              </div>
              {isEdit && (
                <p style={{ ...hintText, margin: '-0.5rem 0 1rem' }}>
                  Each size / colour combination a customer can buy off the shelf. The storefront builds its size and colour
                  pickers — and the catalogue's size and colour filters — from the variants that are shown.
                </p>
              )}

              {showVariantForm && isEdit && (
                <div style={{ background: 'var(--color-surface-raised)', padding: '1rem', borderRadius: 'var(--radius-md)', marginBottom: '1.25rem', border: '1px solid var(--color-border)' }}>
                  <h3 style={{ fontSize: '0.9375rem', fontWeight: 400, marginBottom: '1rem', color: 'var(--color-text)' }}>
                    {editingVariantId ? 'Edit Variant' : 'New Variant'}
                  </h3>
                  <div className="admin-form-grid-3">
                    <Field label="Size">
                      <input style={inputStyle} value={vSize} maxLength={50} onChange={e => setVSize(e.target.value)} placeholder="One size, e.g. M or 40" />
                    </Field>
                    <Field label="Colour">
                      <input style={inputStyle} value={vColor} maxLength={50} onChange={e => setVColor(capInput(e, 'words'))} placeholder="Ivory, Maroon…" />
                    </Field>
                    <Field label="Fabric">
                      <input style={inputStyle} value={vFabric} maxLength={100} onChange={e => setVFabric(capInput(e, 'words'))} placeholder="Raw silk, Cotton…" />
                    </Field>
                    <Field label="SKU" required>
                      <input style={inputStyle} value={vSku} maxLength={100} onChange={e => setVSku(e.target.value)} placeholder="SKU-001" />
                    </Field>
                    <Field label="Price (₹)" required>
                      <input style={inputStyle} type="number" min="0" step="0.01" value={vPrice} onChange={e => setVPrice(e.target.value)} onFocus={e => e.currentTarget.select()} placeholder="0.00" />
                    </Field>
                    <Field label="Stock">
                      <input style={inputStyle} type="number" min="0" step="1" value={vStock} onChange={e => setVStock(e.target.value)} onFocus={e => e.currentTarget.select()} />
                    </Field>
                  </div>
                  {variantError && <p style={{ ...errorText, fontSize: '0.8125rem', marginTop: '0.5rem' }}>{variantError}</p>}
                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '0.75rem' }}>
                    <button style={btnSecondary} onClick={resetVariantForm}>Cancel</button>
                    <button style={btnPrimary} onClick={handleSaveVariant} disabled={variantPending}>
                      {variantPending ? 'Saving...' : 'Save Variant'}
                    </button>
                  </div>
                </div>
              )}
              {!showVariantForm && variantError && <p style={{ ...errorText, fontSize: '0.8125rem', marginBottom: '0.75rem' }}>{variantError}</p>}
              {/* The bag and checkout charge a variant's own price, so one
                  that differs from the base price is charged differently from
                  what the product card shows. Flagged so it is never a surprise. */}
              {offPriceVariants > 0 && (
                <p style={{ ...hintText, color: 'var(--color-warning)', margin: '0 0 0.75rem' }}>
                  {offPriceVariants === 1 ? '1 shown variant is' : `${offPriceVariants} shown variants are`} priced
                  differently from the base price (₹{parseFloat(String(product?.basePrice)).toLocaleString('en-IN')}).
                  Customers pay the variant's price — edit it if that is not intended.
                </p>
              )}

              {isEdit && product && variants.length > 0 ? (
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                    <thead>
                      <tr>
                        {['Size', 'Colour', 'Fabric', 'SKU', 'Price', 'Stock', 'Shown', 'Actions'].map(h => (
                          <th key={h} style={th}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {variants.map(v => {
                        const active = v.isActive !== false
                        return (
                          <tr key={v.id} style={{ opacity: active ? 1 : 0.55 }}>
                            <td style={td}>{v.size || '-'}</td>
                            <td style={td}>{v.colour || '-'}</td>
                            <td style={td}>{v.fabric || '-'}</td>
                            <td style={{ ...td, color: 'var(--color-text-secondary)' }}>{v.sku ?? '-'}</td>
                            <td style={{ ...td, whiteSpace: 'nowrap' }}>₹{parseFloat(v.price).toLocaleString('en-IN')}</td>
                            <td style={td}>{v.stockQty}</td>
                            <td style={td}>
                              <span style={{ fontSize: '0.6875rem', fontWeight: 500, letterSpacing: 'var(--tracking-label)', textTransform: 'uppercase', color: active ? 'var(--color-success)' : 'var(--color-text-muted)' }}>
                                {active ? 'Shown' : 'Hidden'}
                              </span>
                            </td>
                            <td style={td}>
                              <div style={{ display: 'flex', gap: '0.375rem' }}>
                                <button style={btnQuiet} onClick={() => handleEditVariant(v)}>Edit</button>
                                <button
                                  style={btnQuiet}
                                  disabled={variantActiveMutation.isPending}
                                  title={active ? 'Stop selling this variant without deleting it' : 'Offer this variant again'}
                                  onClick={() => variantActiveMutation.mutate({ variantId: v.id, isActive: !active })}
                                >
                                  {active ? 'Hide' : 'Show'}
                                </button>
                                <button
                                  style={{ ...btnSmall, background: 'var(--color-error)', color: 'white' }}
                                  onClick={() => setConfirmVariantId(v.id)}
                                  disabled={variantDeleteMutation.isPending}
                                >
                                  Del
                                </button>
                              </div>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              ) : isEdit ? (
                <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--color-text-secondary)', fontSize: '0.9375rem' }}>
                  No variants yet. Add one above.
                </div>
              ) : null}
            </div>

            {allowsCustomStitching && (
              <MeasurementsCard productId={isEdit ? id! : null} params={product?.measurementParameters ?? []} onChanged={refreshProduct} />
            )}

            <div style={cardStyle}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem' }}>
                <h2 style={cardTitle}>Product Images</h2>
                <button style={btnPrimary} onClick={() => fileInputRef.current?.click()} disabled={imageUploading}>
                  {imageUploading ? 'Uploading…' : '↑ Upload Image'}
                </button>
                <input ref={fileInputRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={handleImageUpload} />
              </div>
              {imageError && <p style={{ ...errorText, fontSize: '0.8125rem', marginBottom: '0.75rem' }}>{imageError}</p>}

              {/* Edit mode: saved photos, selected and unselected alike. AI images
                  are reviewed and published in the AI Image Studio below. */}
              {isEdit && uploadedImages.length > 0 && (
                <>
                  <p style={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)', marginBottom: '0.5rem' }}>
                    Only images marked <strong>shown</strong> appear on the storefront. Hidden ones stay here for you.
                  </p>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', marginBottom: pendingImages.length > 0 ? '0.75rem' : 0 }}>
                    {uploadedImages.map(img => (
                      <div key={img.id} style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem', width: 80 }}>
                        <ImageThumb
                          img={img}
                          busy={imageSelectMutation.isPending}
                          onToggle={() => imageSelectMutation.mutate({ imageId: img.id, isSelected: !img.isSelected })}
                          onDelete={() => setConfirmImageId(img.id)}
                        />
                        {(variantColours.length > 0 || img.colour) && (
                          <select
                            aria-label="Colour this photo shows"
                            title="Colour this photo shows on the storefront"
                            value={variantColours.find(c => c.toLowerCase() === img.colour?.toLowerCase()) ?? img.colour ?? ''}
                            disabled={imageColourMutation.isPending}
                            onChange={e => imageColourMutation.mutate({ imageId: img.id, colour: e.target.value || null })}
                            style={{ width: '100%', fontSize: '0.6875rem', padding: '0.2rem 0.25rem', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-sm)', background: 'white', fontFamily: 'var(--font-body)', color: 'var(--color-text)' }}
                          >
                            <option value="">All colours</option>
                            {/* A colour since removed from every variant stays listed, so it is visible and can be changed. */}
                            {[...variantColours, ...(img.colour && !variantColours.some(c => c.toLowerCase() === img.colour!.toLowerCase()) ? [img.colour] : [])]
                              .map(c => <option key={c} value={c}>{c}</option>)}
                          </select>
                        )}
                      </div>
                    ))}
                  </div>
                  {variantColours.length > 0 && (
                    <p style={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)', margin: '0.5rem 0 0' }}>
                      Pick the colour a photo shows and the storefront shows it when a customer chooses that colour. <strong>All colours</strong> photos show for every colour.
                    </p>
                  )}
                </>
              )}

              {/* Pending images (create mode or freshly uploaded before save) */}
              {pendingImages.length > 0 && (
                <div style={{ marginBottom: '0.75rem' }}>
                  {!isEdit && (
                    <p style={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)', marginBottom: '0.5rem' }}>
                      These will be saved when you create the product.
                    </p>
                  )}
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
                    {pendingImages.map((url, i) => (
                      <div key={i} style={{ position: 'relative', display: 'inline-block' }}>
                        <img
                          src={url}
                          alt=""
                          style={{ width: 80, height: 80, objectFit: 'cover', borderRadius: 'var(--radius-md)', display: 'block', border: '1px solid var(--color-border)', opacity: 0.85 }}
                        />
                        <button
                          type="button"
                          aria-label="Remove image"
                          onClick={() => setPendingImages(prev => prev.filter((_, idx) => idx !== i))}
                          style={{ position: 'absolute', top: 2, right: 2, width: '1.25rem', height: '1.25rem', borderRadius: 'var(--radius-round)', background: 'var(--color-error)', color: 'white', border: 'none', cursor: 'pointer', fontSize: '0.75rem', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0 }}
                        >x</button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Empty state */}
              {(!isEdit || uploadedImages.length === 0) && pendingImages.length === 0 && (
                <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--color-text-secondary)', fontSize: '0.9375rem', border: '1px dashed var(--color-border-strong)', borderRadius: 'var(--radius-md)' }}>
                  No images yet. Upload one above.
                </div>
              )}
            </div>

            {/* FR-11 — only once the product exists: generated images are rows of it. */}
            {isEdit && id && <AiImageStudio productId={id} images={allImages} />}
          </div>

          <div style={{ position: 'sticky', top: '1.5rem' }}>
            <div style={cardStyle}>
              <h2 style={{ ...cardTitle, marginBottom: '1.25rem' }}>Settings</h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                <Field label="Category">
                  <SearchableSelect
                    options={categories}
                    value={categoryId}
                    onChange={setCategoryId}
                    placeholder="Select category…"
                    clearable
                  />
                  <p style={hintText}>Decides which storefront menu page the piece appears on.</p>
                </Field>

                <Field label="Tags">
                  <TagPicker tags={allTags} selected={tagIds} onChange={setTagIds} />
                </Field>

                <Field label="Status">
                  <SearchableSelect
                    options={[
                      { value: 'draft', label: 'Draft' },
                      { value: 'published', label: 'Published' },
                      { value: 'archived', label: 'Archived' },
                    ]}
                    value={status}
                    onChange={v => setStatus(v as typeof status)}
                  />
                  <p style={hintText}>Only <strong>Published</strong> pieces are visible on the storefront.</p>
                </Field>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', paddingTop: '0.5rem' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '0.625rem', cursor: 'pointer', fontSize: '0.9375rem', fontWeight: 500 }}>
                    <input type="checkbox" checked={allowsCustomStitching} onChange={e => setAllowsCustomStitching(e.target.checked)} />
                    Custom Stitching
                  </label>

                  {/* FR-4.3 — shown beside the measurement form on the product
                      page. Only offered when custom stitching is on: without it
                      there is no measurement form for the video to sit next to. */}
                  {allowsCustomStitching && (
                    <div style={{ paddingLeft: '1.5rem' }}>
                      <label htmlFor="how-to-measure" style={labelStyle}>
                        How-to-measure video URL
                      </label>
                      <input
                        id="how-to-measure"
                        type="url"
                        placeholder="https://www.youtube.com/watch?v=…"
                        value={howToMeasureVideoUrl}
                        maxLength={500}
                        onChange={e => setHowToMeasureVideoUrl(e.target.value)}
                        style={inputStyle}
                      />
                      <p style={hintText}>
                        A YouTube or Vimeo link, shown next to the measurement form so a first-time customer can measure
                        themselves. Other sites are not embedded. Leave blank for none.
                      </p>
                    </div>
                  )}
                  <label style={{ display: 'flex', alignItems: 'center', gap: '0.625rem', cursor: 'pointer', fontSize: '0.9375rem', fontWeight: 500 }}>
                    <input type="checkbox" checked={allowsStandardSizing} onChange={e => setAllowsStandardSizing(e.target.checked)} />
                    Standard Sizing
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '0.625rem', cursor: 'pointer', fontSize: '0.9375rem', fontWeight: 500 }}>
                    <input type="checkbox" checked={isSale} onChange={e => setIsSale(e.target.checked)} />
                    On Sale
                    {isSale && <span style={{ fontSize: '0.6875rem', background: 'var(--color-accent)', color: 'white', padding: '0.125rem 0.5rem', fontWeight: 500, letterSpacing: 'var(--tracking-label)' }}>SALE</span>}
                  </label>

                  {/* FR-5.2 — almost every garment should leave this blank and
                      follow the price slab in Settings. It exists for the few
                      things the slab does not cover: unstitched fabric, khadi. */}
                  <div>
                    <label htmlFor="gst-override" style={labelStyle}>
                      GST rate override (%)
                    </label>
                    <input
                      id="gst-override"
                      type="number"
                      min={0}
                      max={100}
                      step="0.01"
                      placeholder="Blank — use the price slab"
                      value={gstRateOverride}
                      onChange={e => setGstRateOverride(e.target.value)}
                      style={inputStyle}
                    />
                    <p style={hintText}>
                      Leave blank for an ordinary garment — GST is then chosen by price per piece
                      (Settings → GST). Enter <strong>0</strong> only for a genuinely exempt item;
                      that is not the same as leaving it blank.
                    </p>
                  </div>
                </div>

                <div style={{ paddingTop: '0.5rem', display: 'flex', flexDirection: 'column', gap: '0.625rem' }}>
                  <button
                    style={{ ...btnPrimary, width: '100%' }}
                    onClick={handleSave}
                    disabled={saveMutation.isPending}
                  >
                    {saveMutation.isPending ? 'Saving...' : isEdit ? 'Save Changes' : 'Create Product'}
                  </button>
                  <Link
                    to="/admin/products"
                    style={{ ...btnSecondary, width: '100%', textAlign: 'center', textDecoration: 'none', display: 'block', boxSizing: 'border-box' as const }}
                  >
                    Cancel
                  </Link>
                </div>

                {saveBlocked && variantDirty && (
                  <div style={{ fontSize: '0.8125rem', color: 'var(--color-error)', padding: '0.5rem', background: 'var(--color-error-bg)', borderRadius: 'var(--radius-md)', border: '1px solid var(--color-error-border)' }}>
                    The variant you are editing is not saved. Click <strong>Save Variant</strong> (or Cancel) first, then Save Changes.
                  </div>
                )}

                {saveMutation.isError && (
                  <div style={{ fontSize: '0.8125rem', color: 'var(--color-error)', padding: '0.5rem', background: 'var(--color-error-bg)', borderRadius: 'var(--radius-md)', border: '1px solid var(--color-error-border)' }}>
                    {getErrorMessage(saveMutation.error)}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

/**
 * Tags grouped by what they describe, as the storefront shows them
 * ("Occasion: Wedding · Reception"). Toggle chips rather than a multi-select
 * dropdown: the whole vocabulary is a few dozen words, and seeing all of it at
 * once is how an admin notices the one they forgot.
 */
function TagPicker({ tags, selected, onChange }: { tags: Tag[]; selected: string[]; onChange: (ids: string[]) => void }) {
  if (tags.length === 0) {
    return (
      <p style={hintText}>
        No tags yet. <Link to="/admin/tags" style={{ color: 'var(--color-accent)' }}>Create some</Link> to describe occasion, fabric and style.
      </p>
    )
  }
  const groups = new Map<string, Tag[]>()
  for (const t of tags) groups.set(t.type, [...(groups.get(t.type) ?? []), t])
  const toggle = (tagId: string) =>
    onChange(selected.includes(tagId) ? selected.filter(x => x !== tagId) : [...selected, tagId])

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.625rem' }}>
      {[...groups].map(([type, list]) => (
        <div key={type}>
          <p style={{ ...labelType, fontSize: '0.625rem', marginBottom: '0.3rem' }}>{TAG_TYPE_LABEL[type] ?? type}</p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.375rem' }}>
            {list.map(t => {
              const on = selected.includes(t.id)
              return (
                <button
                  key={t.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggle(t.id)}
                  style={{
                    padding: '0.3rem 0.6rem', fontSize: '0.75rem', cursor: 'pointer', fontFamily: 'var(--font-body)',
                    border: `1px solid ${on ? 'var(--color-primary)' : 'var(--color-border)'}`,
                    background: on ? 'var(--color-primary)' : 'var(--color-surface)',
                    color: on ? 'var(--color-text-inverse)' : 'var(--color-text-secondary)',
                  }}
                >
                  {t.name}
                </button>
              )
            })}
          </div>
        </div>
      ))}
      <p style={hintText}>Shown on the product page and offered as a filter in the catalogue.</p>
    </div>
  )
}

/**
 * FR-4.1 — the made-to-measure form for this product.
 *
 * Each row is a field on the storefront's "Order in your measurements" page,
 * in this order. The customer types in inches or centimetres and the value is
 * always saved in centimetres under the field's NAME — the packing slip prints
 * that name, so it should read the way a cutter would say it. That is also why
 * there is no unit control here: the parameter's unit is stored as 'cm'.
 *
 * Rows write straight to the API (there is no draft state): a field added here
 * is live on the storefront as soon as it saves.
 */
function MeasurementsCard({ productId, params, onChanged }: {
  productId: string | null
  params: MeasurementParameter[]
  onChanged: () => void
}) {
  const [newName, setNewName] = useState('')
  const [newRequired, setNewRequired] = useState(true)
  const [error, setError] = useState('')
  const sorted = [...params].sort((a, b) => a.sortOrder - b.sortOrder)
  const taken = new Set(sorted.map(p => p.name.trim().toLowerCase()))

  const done = () => { setError(''); onChanged() }
  const fail = (err: unknown) => setError(getErrorMessage(err))

  const addMut = useMutation({
    mutationFn: ({ name, isRequired }: { name: string; isRequired: boolean }) =>
      adminService.products.addMeasurement(productId!, {
        name,
        isRequired,
        unit: 'cm',
        sortOrder: sorted.length ? Math.max(...sorted.map(p => p.sortOrder)) + 1 : 0,
      }),
    onSuccess: () => { setNewName(''); setNewRequired(true); done() },
    onError: fail,
  })
  const updateMut = useMutation({
    mutationFn: ({ paramId, data }: { paramId: string; data: Partial<Omit<MeasurementParameter, 'id'>> }) =>
      adminService.products.updateMeasurement(productId!, paramId, data),
    onSuccess: done,
    onError: fail,
  })
  const removeMut = useMutation({
    mutationFn: (paramId: string) => adminService.products.removeMeasurement(productId!, paramId),
    onSuccess: done,
    onError: fail,
  })
  /* Rewrites every position after a move, rather than swapping two numbers:
     rows created before ordering existed all share sortOrder 0, and swapping
     two equal values would change nothing. */
  const moveMut = useMutation({
    mutationFn: async ({ from, to }: { from: number; to: number }) => {
      const next = [...sorted]
      const [row] = next.splice(from, 1)
      next.splice(to, 0, row)
      await Promise.all(next.map((p, i) => (p.sortOrder === i
        ? null
        : adminService.products.updateMeasurement(productId!, p.id, { sortOrder: i }))))
    },
    onSuccess: done,
    onError: (err) => { fail(err); onChanged() },
  })
  const busy = addMut.isPending || updateMut.isPending || removeMut.isPending || moveMut.isPending

  function add(name: string, isRequired = newRequired) {
    const clean = name.trim().replace(/\s+/g, ' ')
    if (!clean) { setError('Enter a measurement name.'); return }
    if (taken.has(clean.toLowerCase())) { setError(`"${clean}" is already on this form.`); return }
    addMut.mutate({ name: clean, isRequired })
  }

  const suggestions = COMMON_MEASUREMENTS.filter(n => !taken.has(n.toLowerCase()))

  return (
    <div style={cardStyle}>
      <h2 style={{ ...cardTitle, marginBottom: '0.5rem' }}>Measurement Form</h2>
      <p style={{ ...hintText, margin: '0 0 1rem' }}>
        The fields a customer fills in on this product's <em>Order in your measurements</em> page, in this order.
        Customers type in inches or centimetres; values are saved in centimetres. With no fields here, the
        storefront uses the standard set for the garment.
      </p>

      {!productId ? (
        <p style={{ fontSize: '0.8125rem', color: 'var(--color-text-secondary)' }}>Save product first, then add its measurements here.</p>
      ) : (
        <>
          {sorted.length > 0 ? (
            <div style={{ overflowX: 'auto', marginBottom: '1rem' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr>
                    {['#', 'Measurement', 'Required', ''].map(h => <th key={h} style={th}>{h}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {sorted.map((p, i) => (
                    <tr key={p.id}>
                      <td style={{ ...td, color: 'var(--color-text-muted)', width: '2.5rem' }}>{i + 1}</td>
                      <td style={td}>
                        <input
                          key={p.name}
                          defaultValue={p.name}
                          maxLength={100}
                          aria-label={`Rename ${p.name}`}
                          style={{ ...inputStyle, padding: '0.4rem 0.6rem', fontSize: '0.875rem' }}
                          onBlur={e => {
                            const clean = capText(e.currentTarget.value.trim().replace(/\s+/g, ' '), 'words')
                            if (!clean || (clean.toLowerCase() !== p.name.toLowerCase() && taken.has(clean.toLowerCase()))) {
                              e.currentTarget.value = p.name
                              if (clean) setError(`"${clean}" is already on this form.`)
                              return
                            }
                            if (clean !== p.name) updateMut.mutate({ paramId: p.id, data: { name: clean } })
                          }}
                          onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur() }}
                        />
                      </td>
                      <td style={td}>
                        <input
                          type="checkbox"
                          checked={p.isRequired}
                          disabled={busy}
                          aria-label={`${p.name} is required`}
                          onChange={e => updateMut.mutate({ paramId: p.id, data: { isRequired: e.target.checked } })}
                        />
                      </td>
                      <td style={{ ...td, whiteSpace: 'nowrap' }}>
                        <div style={{ display: 'flex', gap: '0.375rem', justifyContent: 'flex-end' }}>
                          <button style={btnQuiet} disabled={busy || i === 0} aria-label={`Move ${p.name} up`} onClick={() => moveMut.mutate({ from: i, to: i - 1 })}>↑</button>
                          <button style={btnQuiet} disabled={busy || i === sorted.length - 1} aria-label={`Move ${p.name} down`} onClick={() => moveMut.mutate({ from: i, to: i + 1 })}>↓</button>
                          <button style={{ ...btnSmall, background: 'var(--color-error)', color: 'white' }} disabled={busy} onClick={() => removeMut.mutate(p.id)}>Del</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p style={{ fontSize: '0.8125rem', color: 'var(--color-text-secondary)', marginBottom: '1rem' }}>
              No custom fields yet — the storefront is showing the garment's standard set.
            </p>
          )}

          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
            <input
              style={{ ...inputStyle, flex: '1 1 14rem', width: 'auto' }}
              value={newName}
              maxLength={100}
              placeholder="e.g. Chest, Kurta length"
              aria-label="New measurement name"
              onChange={e => { setNewName(capInput(e, 'words')); setError('') }}
              onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); add(newName) } }}
            />
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.8125rem', cursor: 'pointer' }}>
              <input type="checkbox" checked={newRequired} onChange={e => setNewRequired(e.target.checked)} />
              Required
            </label>
            <button style={btnPrimary} disabled={busy} onClick={() => add(newName)}>Add</button>
          </div>
          {error && <p style={{ ...errorText, fontSize: '0.8125rem', marginTop: '0.5rem' }}>{error}</p>}

          {suggestions.length > 0 && (
            <div style={{ marginTop: '1rem' }}>
              <p style={{ ...labelType, fontSize: '0.625rem', marginBottom: '0.375rem' }}>Quick add</p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.375rem' }}>
                {suggestions.map(n => (
                  <button
                    key={n}
                    type="button"
                    disabled={busy}
                    onClick={() => add(n, true)}
                    style={{ padding: '0.3rem 0.6rem', fontSize: '0.75rem', cursor: 'pointer', fontFamily: 'var(--font-body)', border: '1px dashed var(--color-border-strong)', background: 'var(--color-surface)', color: 'var(--color-text-secondary)' }}
                  >
                    + {n}
                  </button>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}

type ImageThumbProps = {
  img: { id: string; url: string; isSelected: boolean; sortOrder: number }
  busy?: boolean
  onToggle?: () => void
  onDelete: () => void
}

/**
 * One product image (FR-11.3).
 *
 * ⚠️ A hidden image is shown **faded with a HIDDEN badge**, not removed from the
 * grid. If it disappeared, an admin would have no way to bring it back and would
 * reasonably assume unselecting had deleted it.
 *
 * The visibility button is always rendered, not revealed on hover like delete:
 * whether an image is published is state the admin needs to read at a glance,
 * and hover reveals nothing on a touch screen.
 */
function ImageThumb({ img, busy, onToggle, onDelete }: ImageThumbProps) {
  const [hover, setHover] = useState(false)
  const hidden = !img.isSelected

  return (
    <div
      style={{ position: 'relative', display: 'inline-block' }}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onFocus={() => setHover(true)}
    >
      <img
        src={img.url}
        alt=""
        style={{
          width: 80, height: 80, objectFit: 'cover', borderRadius: 'var(--radius-md)', display: 'block',
          border: hidden
            ? '1px dashed var(--color-border-strong)'
            : img.sortOrder === 0 ? '2px solid var(--color-primary)' : '1px solid var(--color-border)',
          opacity: hidden ? 0.4 : 1,
          filter: hidden ? 'grayscale(1)' : 'none',
        }}
      />
      {hidden ? (
        <span style={{ position: 'absolute', bottom: 2, left: 2, fontSize: '0.5625rem', background: 'var(--color-text-muted)', color: 'white', padding: '0.1rem 0.25rem', fontWeight: 600, letterSpacing: '0.06em' }}>
          HIDDEN
        </span>
      ) : img.sortOrder === 0 ? (
        <span style={{ position: 'absolute', bottom: 2, left: 2, fontSize: '0.5625rem', background: 'var(--color-primary)', color: 'white', padding: '0.1rem 0.25rem', fontWeight: 600, letterSpacing: '0.06em' }}>
          MAIN
        </span>
      ) : null}

      {onToggle && (
        <button
          type="button"
          title={hidden ? 'Show on storefront' : 'Hide from storefront'}
          aria-label={hidden ? 'Show on storefront' : 'Hide from storefront'}
          disabled={busy}
          style={{
            position: 'absolute', bottom: 2, right: 2,
            fontSize: '0.5625rem', fontWeight: 600, letterSpacing: '0.06em',
            padding: '0.15rem 0.3rem', cursor: busy ? 'wait' : 'pointer',
            border: 'none', background: hidden ? 'var(--color-primary)' : 'rgb(26 23 20 / 0.6)', color: 'white',
          }}
          onClick={onToggle}
        >
          {hidden ? 'SHOW' : 'HIDE'}
        </button>
      )}

      {hover && (
        <button
          type="button"
          aria-label="Delete image"
          style={{ position: 'absolute', top: 2, right: 2, width: '1.25rem', height: '1.25rem', borderRadius: 'var(--radius-round)', background: 'var(--color-error)', color: 'white', border: 'none', cursor: 'pointer', fontSize: '0.75rem', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0 }}
          onClick={onDelete}
        >
          x
        </button>
      )}
    </div>
  )
}
