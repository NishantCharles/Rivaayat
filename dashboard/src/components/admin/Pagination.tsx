import { usePageClamp } from '@/lib/usePageClamp'

interface Props {
  page: number
  totalPages: number
  total: number
  limit: number
  onPageChange: (page: number) => void
}

export default function Pagination({ page, totalPages, total, limit, onPageChange }: Props) {
  usePageClamp(page, totalPages, total, onPageChange)

  if (totalPages <= 1) return null

  const from = (page - 1) * limit + 1
  const to = Math.min(page * limit, total)

  const pages: (number | '...')[] = []
  if (totalPages <= 7) {
    for (let i = 1; i <= totalPages; i++) pages.push(i)
  } else {
    pages.push(1)
    if (page > 3) pages.push('...')
    for (let i = Math.max(2, page - 1); i <= Math.min(totalPages - 1, page + 1); i++) pages.push(i)
    if (page < totalPages - 2) pages.push('...')
    pages.push(totalPages)
  }

  const btnBase: React.CSSProperties = {
    padding: '0.375rem 0.625rem',
    minWidth: '2rem',
    height: '2rem',
    borderRadius: 'var(--radius-md)',
    border: '1px solid var(--color-border)',
    cursor: 'pointer',
    fontSize: '0.875rem',
    fontFamily: 'var(--font-body)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    lineHeight: 1,
  }

  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.875rem 1rem', borderTop: '1px solid var(--color-border)', flexWrap: 'wrap', gap: '0.75rem' }}>
      <span style={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)' }}>
        Showing {from}–{to} of {total}
      </span>
      <div style={{ display: 'flex', gap: '0.25rem', alignItems: 'center' }}>
        <button
          style={{ ...btnBase, background: page === 1 ? 'var(--color-surface-raised)' : 'white', color: page === 1 ? 'var(--color-text-secondary)' : 'var(--color-text)' }}
          onClick={() => onPageChange(page - 1)}
          disabled={page === 1}
        >‹</button>
        {pages.map((p, i) =>
          p === '...' ? (
            <span key={`e${i}`} style={{ padding: '0 0.25rem', color: 'var(--color-text-secondary)', fontSize: '0.875rem' }}>…</span>
          ) : (
            <button
              key={p}
              style={{ ...btnBase, background: p === page ? 'var(--color-primary)' : 'white', color: p === page ? 'white' : 'var(--color-text)', border: p === page ? '1px solid var(--color-primary)' : '1px solid var(--color-border)', fontWeight: p === page ? 700 : 400 }}
              onClick={() => onPageChange(p as number)}
            >{p}</button>
          )
        )}
        <button
          style={{ ...btnBase, background: page === totalPages ? 'var(--color-surface-raised)' : 'white', color: page === totalPages ? 'var(--color-text-secondary)' : 'var(--color-text)' }}
          onClick={() => onPageChange(page + 1)}
          disabled={page === totalPages}
        >›</button>
      </div>
    </div>
  )
}
