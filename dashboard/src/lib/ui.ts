import type { CSSProperties } from 'react'

/*
 * The storefront's control typography, for the inline style objects the admin
 * pages build their buttons and labels from. Spread LAST so it wins over the
 * size and weight a page set for itself:
 *
 *   const btnPrimary = { background: …, padding: …, ...btnType }
 *
 * Buttons are the storefront's 11px uppercase label at 0.14em; field labels
 * are its .field-label at 0.08em in muted ink. Change the look here and every
 * admin page follows.
 */
export const btnType: CSSProperties = {
  fontSize: '0.6875rem',
  fontWeight: 500,
  letterSpacing: 'var(--tracking-button)',
  textTransform: 'uppercase',
  lineHeight: 1.2,
}

export const labelType: CSSProperties = {
  fontSize: '0.6875rem',
  fontWeight: 500,
  letterSpacing: 'var(--tracking-label)',
  textTransform: 'uppercase',
  color: 'var(--color-text-muted)',
}
