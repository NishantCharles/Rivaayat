import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { adminService } from '@/services/admin.service'
import { btnType, labelType } from '@/lib/ui'
import type { ConditionsDraft } from '@/lib/discountConditions'

const inputStyle: React.CSSProperties = { width: '100%', padding: '0.625rem 0.75rem', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)', fontSize: '0.9375rem', outline: 'none', fontFamily: 'var(--font-body)', boxSizing: 'border-box', background: 'white' }
const labelStyle: React.CSSProperties = { fontSize: '0.8125rem', fontWeight: 600, color: 'var(--color-text)', marginBottom: '0.375rem', display: 'block', ...labelType }
const hintStyle: React.CSSProperties = { fontSize: '0.75rem', color: 'var(--color-text-secondary)', marginTop: '0.25rem' }
const chip: React.CSSProperties = { display: 'inline-flex', alignItems: 'center', gap: '0.375rem', padding: '0.25rem 0.5rem', border: '1px solid var(--color-border)', borderRadius: '999px', fontSize: '0.8125rem', background: 'white' }
const chipBtn: React.CSSProperties = { background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-text-muted)', fontSize: '1rem', lineHeight: 1, padding: 0 }
const resultBtn: React.CSSProperties = { display: 'block', width: '100%', textAlign: 'left', padding: '0.5rem 0.75rem', background: 'white', border: 'none', borderBottom: '1px solid var(--color-border)', cursor: 'pointer', fontFamily: 'var(--font-body)', fontSize: '0.875rem' }

interface Props {
  value: ConditionsDraft
  onChange: (next: ConditionsDraft) => void
}

/**
 * Structured editor for a direct discount's conditions. Every condition set
 * must hold for the discount to apply; none set = it always applies.
 */
export function DiscountConditionsEditor({ value, onChange }: Props) {
  const [search, setSearch] = useState('')
  const [debounced, setDebounced] = useState('')
  const [names, setNames] = useState<Record<string, string>>({})

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 250)
    return () => clearTimeout(t)
  }, [search])

  const { data: categoryPage } = useQuery({
    queryKey: ['admin', 'categories', 'all-for-discounts'],
    queryFn: () => adminService.categories.listAll(),
  })
  const categories = categoryPage?.items ?? []

  const { data: results, isFetching } = useQuery({
    queryKey: ['admin', 'products', 'discount-picker', debounced],
    queryFn: () => adminService.products.getAll({ search: debounced, limit: 8 }),
    enabled: debounced.length >= 2,
  })

  // Names for products already on the discount (an edit), read once each.
  const missing = value.productIds.filter((id) => !names[id]).join(',')
  useEffect(() => {
    if (!missing) return
    let cancelled = false
    Promise.all(missing.split(',').map((id) =>
      adminService.products.getOne(id).then((p) => [id, p.name] as const).catch(() => [id, 'Product no longer exists'] as const),
    )).then((pairs) => {
      if (!cancelled) setNames((prev) => ({ ...prev, ...Object.fromEntries(pairs) }))
    })
    return () => { cancelled = true }
  }, [missing])

  const set = (patch: Partial<ConditionsDraft>) => onChange({ ...value, ...patch })
  const toggleCategory = (slug: string) =>
    set({ categorySlugs: value.categorySlugs.includes(slug) ? value.categorySlugs.filter((s) => s !== slug) : [...value.categorySlugs, slug] })

  return (
    <div style={{ border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)', padding: '1rem' }}>
      <div style={{ ...labelType, marginBottom: '0.75rem' }}>Applies when every condition below holds — leave all empty to apply to every order</div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
        <div>
          <label style={labelStyle} htmlFor="dd-min-amount">Minimum order (₹)</label>
          <input id="dd-min-amount" style={inputStyle} inputMode="decimal" value={value.minAmount} placeholder="Any" onChange={(e) => set({ minAmount: e.target.value })} />
        </div>
        <div>
          <label style={labelStyle} htmlFor="dd-min-items">Minimum items</label>
          <input id="dd-min-items" style={inputStyle} inputMode="numeric" value={value.minItems} placeholder="Any" onChange={(e) => set({ minItems: e.target.value })} />
        </div>
      </div>

      <div style={{ marginBottom: '1rem' }}>
        <span style={labelStyle}>Categories</span>
        {categories.length === 0 ? (
          <div style={hintStyle}>No categories yet.</div>
        ) : (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
            {categories.map((c) => (
              <label key={c.id} style={{ ...chip, cursor: 'pointer', borderColor: value.categorySlugs.includes(c.slug) ? 'var(--color-primary)' : 'var(--color-border)' }}>
                <input type="checkbox" checked={value.categorySlugs.includes(c.slug)} onChange={() => toggleCategory(c.slug)} />
                {c.name}
              </label>
            ))}
          </div>
        )}
        <div style={hintStyle}>The bag must hold something from at least one ticked category (sub-categories count).</div>
      </div>

      <div>
        <label style={labelStyle} htmlFor="dd-product-search">Products</label>
        {value.productIds.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.5rem' }}>
            {value.productIds.map((id) => (
              <span key={id} style={chip}>
                {names[id] ?? 'Loading…'}
                <button type="button" style={chipBtn} aria-label={`Remove ${names[id] ?? 'product'}`} onClick={() => set({ productIds: value.productIds.filter((p) => p !== id) })}>×</button>
              </span>
            ))}
          </div>
        )}
        <input id="dd-product-search" style={inputStyle} value={search} placeholder="Search products to add…" onChange={(e) => setSearch(e.target.value)} />
        {debounced.length >= 2 && (
          <div style={{ border: '1px solid var(--color-border)', borderTop: 'none', maxHeight: '12rem', overflowY: 'auto' }}>
            {isFetching && !results ? (
              <div style={{ padding: '0.5rem 0.75rem', ...hintStyle }}>Searching…</div>
            ) : (results?.items ?? []).length === 0 ? (
              <div style={{ padding: '0.5rem 0.75rem', ...hintStyle }}>No products match.</div>
            ) : (
              (results?.items ?? []).map((p) => {
                const added = value.productIds.includes(p.id)
                return (
                  <button
                    key={p.id}
                    type="button"
                    style={{ ...resultBtn, color: added ? 'var(--color-text-muted)' : 'var(--color-text)' }}
                    disabled={added}
                    onClick={() => {
                      setNames((prev) => ({ ...prev, [p.id]: p.name }))
                      set({ productIds: [...value.productIds, p.id] })
                      setSearch('')
                    }}
                  >
                    {p.name}
                    {p.status !== 'published' && <span style={{ marginLeft: '0.5rem', ...btnType, color: 'var(--color-text-muted)' }}>{p.status}</span>}
                    {added && <span style={{ float: 'right', ...btnType }}>Added</span>}
                  </button>
                )
              })
            )}
          </div>
        )}
        <div style={hintStyle}>The bag must hold at least one of these products.</div>
      </div>
    </div>
  )
}
