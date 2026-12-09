import type { ChangeEvent } from 'react'

/* Auto-capitalisation for admin fields that hold display text (names, titles,
   descriptions, notes). Opt-in per field, never global: several admin fields
   are codes the API matches case-sensitively — `payment_provider` is looked up
   as-is (`"Razorpay"` is no gateway), permission keys and policy slugs must be
   lowercase — and URLs, emails, sizes and SKUs must stay as typed.

   Only lowercase a–z is ever raised; nothing is lowercased, so "GST" or "XL"
   typed on purpose survive, and Hindi/Urdu text is untouched. The length never
   changes, which is what lets `capInput` keep the caret where it was. */
export type CapMode = 'words' | 'first'

/** 'words': first letter of every word (short names, titles).
    'first': first letter of the whole text only (descriptions, notes).
    A word starts after a space or line break only, so "men's" stays "Men's". */
export function capText(value: string, mode: CapMode): string {
  return mode === 'words'
    ? value.replace(/(^|\s)([a-z])/g, (_m, sep: string, c: string) => sep + c.toUpperCase())
    : value.replace(/^(\s*)([a-z])/, (_m, sep: string, c: string) => sep + c.toUpperCase())
}

/** For a controlled field's onChange: `setName(capInput(e, 'words'))`.
    Writes the capitalised text to the element first, so React finds the DOM
    already matching state and does not rewrite it — a rewrite would throw the
    caret to the end when editing mid-text. Skipped while an IME is composing. */
export function capInput(e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>, mode: CapMode): string {
  const el = e.target
  if ((e.nativeEvent as InputEvent).isComposing) return el.value
  const next = capText(el.value, mode)
  if (next !== el.value) {
    const { selectionStart, selectionEnd } = el
    el.value = next
    if (selectionStart !== null && selectionEnd !== null) el.setSelectionRange(selectionStart, selectionEnd)
  }
  return next
}
