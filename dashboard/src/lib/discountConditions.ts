/**
 * The conditions a direct discount may carry — the same four keys the API
 * evaluates (`direct-discounts/discount-conditions.ts`). Anything else is
 * refused on save, so this form offers exactly these and nothing more.
 */
export interface DiscountConditions {
  minAmount?: number
  minItems?: number
  categorySlugs?: string[]
  productIds?: string[]
}

/** Form state: strings for the number inputs, lists for the pickers. */
export interface ConditionsDraft {
  minAmount: string
  minItems: string
  categorySlugs: string[]
  productIds: string[]
}

export const EMPTY_CONDITIONS: ConditionsDraft = { minAmount: '', minItems: '', categorySlugs: [], productIds: [] }

export function draftFromConditions(c: Record<string, unknown> | null | undefined): ConditionsDraft {
  const list = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [])
  const num = (v: unknown) => (v === undefined || v === null || v === '' ? '' : String(v))
  return {
    minAmount: num(c?.minAmount),
    minItems: num(c?.minItems),
    categorySlugs: list(c?.categorySlugs),
    productIds: list(c?.productIds),
  }
}

/** Why the draft cannot be saved, or null. */
export function conditionsDraftError(d: ConditionsDraft): string | null {
  if (d.minAmount.trim() && !(Number(d.minAmount) >= 0)) return 'Minimum order must be 0 or more.'
  if (d.minItems.trim() && !(Number.isInteger(Number(d.minItems)) && Number(d.minItems) >= 1)) {
    return 'Minimum items must be a whole number of 1 or more.'
  }
  return null
}

/**
 * The payload value: an object of only the conditions set, or `null` for
 * "always applies".
 *
 * ⚠️ `null`, not omitted. On an edit an omitted field is "unchanged", so
 * removing the last condition would otherwise leave the old ones in force.
 */
export function conditionsFromDraft(d: ConditionsDraft): DiscountConditions | null {
  const out: DiscountConditions = {}
  if (d.minAmount.trim()) out.minAmount = Number(d.minAmount)
  if (d.minItems.trim()) out.minItems = Number(d.minItems)
  if (d.categorySlugs.length) out.categorySlugs = d.categorySlugs
  if (d.productIds.length) out.productIds = d.productIds
  return Object.keys(out).length ? out : null
}

const KNOWN_KEYS = ['minAmount', 'minItems', 'categorySlugs', 'productIds']

/** Keys the API does not understand. Such a discount never applies (it fails closed). */
export function unknownConditionKeys(c: Record<string, unknown> | null | undefined): string[] {
  return Object.keys(c ?? {}).filter((k) => !KNOWN_KEYS.includes(k))
}

/** One-line summary for the table. */
export function describeConditions(
  c: Record<string, unknown> | null | undefined,
  categoryNames: Map<string, string>,
): string {
  const unknown = unknownConditionKeys(c)
  if (unknown.length) return `Never applies — unrecognised condition: ${unknown.join(', ')}`
  const d = draftFromConditions(c)
  const parts: string[] = []
  if (d.minAmount) parts.push(`Order ≥ ₹${Number(d.minAmount).toLocaleString('en-IN')}`)
  if (d.minItems) parts.push(`${d.minItems}+ items`)
  if (d.categorySlugs.length) parts.push(`In ${d.categorySlugs.map((s) => categoryNames.get(s) ?? s).join(', ')}`)
  if (d.productIds.length) parts.push(`${d.productIds.length} chosen product${d.productIds.length === 1 ? '' : 's'}`)
  return parts.length ? parts.join(' · ') : 'Always'
}
