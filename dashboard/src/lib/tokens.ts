// Design tokens as JS constants — mirrors the @theme block in index.css, which
// itself carries the storefront's values (Frontend/Rivaayat-Frontend,
// src/styles/tokens.css). Use these only when CSS classes aren't enough (e.g.
// chart colors, canvas, inline styles). For all UI, prefer var(--color-…).

export const colors = {
  // Ink — primary actions, headings
  primary:         '#1A1714',
  primaryHover:    '#4A443C',
  primaryLight:    '#4A443C',
  primaryMuted:    '#F2EDE4',

  // Madder — the one accent
  emphasis:        '#9C4A21',
  emphasisHover:   '#7E3A18',
  emphasisMuted:   '#F6EDE6',

  accent:          '#9C4A21',
  accentHover:     '#7E3A18',
  accentLight:     '#F6EDE6',

  background:      '#FAF8F4',
  surface:         '#FFFFFF',
  surfaceRaised:   '#F2EDE4',

  text:            '#1A1714',
  textSecondary:   '#4A443C',
  textMuted:       '#675F53',
  textInverse:     '#FAF8F4',

  border:          '#DDD6CA',
  borderStrong:    '#9A9081',

  success:         '#3F6B4A',
  error:           '#9B3226',
  warning:         '#8A6A1F',
  info:            '#2B3A4A',
} as const;

export const fonts = {
  heading: "'Calone', 'Futura', 'Avenir Next', sans-serif",
  body:    "'Manrope', 'Inter', system-ui, sans-serif",
} as const;

// Helper: read a CSS var at runtime (always in sync with index.css)
export function cssVar(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}
