import { Link } from 'react-router-dom'

/* ── RIVAAYAT wordmark ─────────────────────────────────────────────
   The storefront's logo, set the same way (Frontend/Rivaayat-Frontend,
   components/layout/Wordmark.tsx + the .wordmark rules in components.css):
   live text in Cormorant Garamond, uppercase, widely tracked, in the brand
   green. Live text stays crisp at every size and is read by screen readers,
   and the two apps can no longer drift apart the way an image export did.

   The trailing padding-left matches the tracking, so the letter-spacing
   after the final T does not push the mark visibly off-centre.
   ───────────────────────────────────────────────────────────────── */

const SIZES = {
  sm: { fontSize: '1.0625rem', letterSpacing: '0.18em' },
  md: { fontSize: '1.375rem', letterSpacing: '0.2em' },
  lg: { fontSize: '2rem', letterSpacing: '0.22em' },
} as const

type Props = {
  size?: keyof typeof SIZES
  /** Any CSS colour. Defaults to the brand green; pass on-dark over the sidebar. */
  color?: string
  /** Wrap in a link to home. Set false when already inside a link. */
  asLink?: boolean
  onClick?: () => void
  className?: string
}

export default function Wordmark({
  size = 'md',
  color = 'var(--color-brand)',
  asLink = true,
  onClick,
  className,
}: Props) {
  const { fontSize, letterSpacing } = SIZES[size]
  const mark = (
    <span
      className={className}
      style={{
        display: 'block',
        fontFamily: 'var(--font-wordmark)',
        fontWeight: 400,
        fontSynthesis: 'none',
        fontSize,
        letterSpacing,
        paddingLeft: letterSpacing,
        textTransform: 'uppercase',
        lineHeight: 1,
        whiteSpace: 'nowrap',
        color,
      }}
    >
      Rivaayat
    </span>
  )

  if (!asLink) return mark

  return (
    <Link
      to="/"
      onClick={onClick}
      aria-label="Rivaayat — home"
      style={{ textDecoration: 'none', display: 'inline-flex', flexShrink: 0 }}
    >
      {mark}
    </Link>
  )
}
