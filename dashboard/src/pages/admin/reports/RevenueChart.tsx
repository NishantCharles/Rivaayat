import { useState } from 'react'
import type { SalesPoint } from '@/services/report.service'

/**
 * Daily revenue, one bar per day.
 *
 * Bars rather than a line: the days are discrete buckets and a small shop has
 * many zero days — a line dipping to the baseline and back reads as a trend that
 * is not there, while a missing bar reads correctly as "nothing that day".
 *
 * One series, so no legend — the heading names it. Values are not printed on
 * every bar; the hover tooltip carries the exact figure and the axis carries the
 * scale.
 */

const BAR = 'var(--color-primary-light)'   // 9.6:1 on white — a readable mark
const GRID = 'var(--color-border)'         // 1.5:1 — deliberately recessive
const MIN_BAR = 2                          // a zero day still shows a hairline
const GAP = 2                              // surface gap between adjacent bars

const inr = (n: number) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n)

/** "2026-09-07" -> "7 Sep". Split by hand: `new Date` would drag it through UTC. */
function shortDate(iso: string) {
  const [, m, d] = iso.split('-').map(Number)
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  return `${d} ${months[m - 1]}`
}

/** A round-ish number at or above the peak, so the axis reads cleanly. */
function niceMax(peak: number) {
  if (peak <= 0) return 1000
  const mag = Math.pow(10, Math.floor(Math.log10(peak)))
  return Math.ceil(peak / (mag / 2)) * (mag / 2)
}

export default function RevenueChart({ data }: { data: SalesPoint[] }) {
  const [hover, setHover] = useState<number | null>(null)

  const W = 1000
  const H = 260
  const PAD = { top: 16, right: 8, bottom: 28, left: 64 }
  const plotW = W - PAD.left - PAD.right
  const plotH = H - PAD.top - PAD.bottom

  const peak = Math.max(...data.map((d) => d.revenue), 0)
  const max = niceMax(peak)
  const slot = data.length > 0 ? plotW / data.length : plotW
  const barW = Math.max(1, slot - GAP)

  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(max * f))

  // Enough labels to orient without overlapping — roughly one per 90px
  const labelEvery = Math.max(1, Math.ceil(data.length / Math.floor(plotW / 90)))

  const active = hover !== null ? data[hover] : null

  return (
    <div style={{ position: 'relative' }}>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        style={{ width: '100%', height: 'auto', display: 'block', overflow: 'visible' }}
        role="img"
        aria-label={`Daily revenue from ${data[0]?.date ?? ''} to ${data[data.length - 1]?.date ?? ''}`}
        onMouseLeave={() => setHover(null)}
      >
        {ticks.map((t) => {
          const y = PAD.top + plotH - (max === 0 ? 0 : (t / max) * plotH)
          return (
            <g key={t}>
              <line x1={PAD.left} x2={W - PAD.right} y1={y} y2={y} stroke={GRID} strokeWidth={1} />
              <text
                x={PAD.left - 10}
                y={y + 4}
                textAnchor="end"
                fontSize={11}
                fill="var(--color-text-muted)"
                fontFamily="var(--font-body)"
              >
                {t >= 1000 ? `${Math.round(t / 1000)}k` : t}
              </text>
            </g>
          )
        })}

        {data.map((d, i) => {
          const h = max === 0 ? 0 : (d.revenue / max) * plotH
          const barH = d.revenue > 0 ? Math.max(h, MIN_BAR) : 0
          const x = PAD.left + i * slot + GAP / 2
          const y = PAD.top + plotH - barH
          return (
            <g key={d.date}>
              {/* Hit target spans the whole slot, not just the bar */}
              <rect
                x={PAD.left + i * slot}
                y={PAD.top}
                width={slot}
                height={plotH}
                fill={hover === i ? 'rgba(26,23,20,0.05)' : 'transparent'}
                onMouseEnter={() => setHover(i)}
              />
              {barH > 0 && (
                <rect
                  x={x}
                  y={y}
                  width={barW}
                  height={barH}
                  rx={Math.min(4, barW / 2)}
                  fill={BAR}
                  opacity={hover === null || hover === i ? 1 : 0.45}
                  pointerEvents="none"
                />
              )}
              {i % labelEvery === 0 && (
                <text
                  x={PAD.left + i * slot + slot / 2}
                  y={H - 8}
                  textAnchor="middle"
                  fontSize={11}
                  fill="var(--color-text-muted)"
                  fontFamily="var(--font-body)"
                  pointerEvents="none"
                >
                  {shortDate(d.date)}
                </text>
              )}
            </g>
          )
        })}

        <line
          x1={PAD.left}
          x2={W - PAD.right}
          y1={PAD.top + plotH}
          y2={PAD.top + plotH}
          stroke="var(--color-border-strong)"
          strokeWidth={1}
        />
      </svg>

      {active && (
        <div
          style={{
            position: 'absolute',
            top: 0,
            // Follows the hovered slot, flipping side near the right edge so it
            // never spills out of the card
            left: `${((hover! + 0.5) / data.length) * 100}%`,
            transform: hover! > data.length * 0.7 ? 'translateX(-100%)' : 'translateX(0)',
            marginLeft: hover! > data.length * 0.7 ? '-0.5rem' : '0.5rem',
            background: 'var(--color-text)',
            color: 'white',
            padding: '0.5rem 0.75rem',
            borderRadius: 'var(--radius-md)',
            fontSize: '0.8125rem',
            whiteSpace: 'nowrap',
            pointerEvents: 'none',
            zIndex: 2,
          }}
        >
          <div style={{ fontWeight: 600 }}>{shortDate(active.date)}</div>
          <div>{inr(active.revenue)}</div>
          <div style={{ opacity: 0.75 }}>
            {active.orders} order{active.orders === 1 ? '' : 's'}
          </div>
        </div>
      )}
    </div>
  )
}
