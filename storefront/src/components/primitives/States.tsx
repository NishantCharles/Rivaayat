import type { ReactNode } from 'react';
import { Button } from './Button';
import { errorText } from '@/api/client';
import { cx } from '@/lib/utils';

/* The in-between states an API-backed page has and the design build never
   needed: waiting, failed, and a message after a form. */

export function Notice({ tone = 'info', children, className }: { tone?: 'info' | 'success' | 'error'; children: ReactNode; className?: string }) {
  return (
    <div className={cx('notice', `notice-${tone}`, className)} role={tone === 'error' ? 'alert' : 'status'}>
      {children}
    </div>
  );
}

/** A failed read, with a way to try again. */
export function LoadError({ error, onRetry, title = 'This did not load' }: { error: unknown; onRetry?: () => void; title?: string }) {
  return (
    <div className="stack-md" style={{ textAlign: 'center', paddingBlock: '4rem' }}>
      <h2 className="t-h3">{title}</h2>
      <p className="t-sm measure" style={{ margin: '0 auto', color: 'var(--color-ink-muted)' }}>{errorText(error)}</p>
      {onRetry && <div><Button variant="secondary" onClick={onRetry}>Try again</Button></div>}
    </div>
  );
}

export function Spinner({ label = 'Loading' }: { label?: string }) {
  return <span className="spinner" role="status" aria-label={label} />;
}

export function PageLoading({ label = 'Loading' }: { label?: string }) {
  return (
    <div className="container section-xl" style={{ display: 'grid', placeItems: 'center' }}>
      <Spinner label={label} />
    </div>
  );
}

/** Card-shaped placeholders, so the grid does not jump when products land. */
export function ProductGridSkeleton({ count = 6, columns = 3 }: { count?: number; columns?: 3 | 4 }) {
  return (
    <div className={columns === 3 ? 'grid-products-3' : 'grid-products'} aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="stack-sm">
          <div className="media media-product shimmer" />
          <div className="shimmer" style={{ height: '0.9rem', width: '70%' }} />
          <div className="shimmer" style={{ height: '0.8rem', width: '35%' }} />
        </div>
      ))}
    </div>
  );
}
