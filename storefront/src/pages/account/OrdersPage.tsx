import { Link } from 'react-router-dom';
import { useQuery } from '@/lib/useQuery';
import { listOrders } from '@/api/orders';
import { ORDER_STATUS_LABEL } from '@/lib/orders';
import { formatDate, inrExact } from '@/lib/utils';
import { asset } from '@/lib/image';
import { LoadError, Spinner } from '@/components/primitives/States';
import { ButtonLink } from '@/components/primitives/Button';

/* The customer's order history, newest first. */
export function OrdersPage() {
  const q = useQuery('me:orders', listOrders, { ttl: 30_000 });

  return (
    <div className="stack-lg">
      <div className="account-section-head">
        <h2 className="t-h3">Orders</h2>
      </div>

      {q.loading ? <Spinner label="Loading your orders" />
        : q.error ? <LoadError error={q.error} onRetry={q.reload} title="Your orders did not load" />
        : !q.data!.length ? (
          <div className="account-empty stack-md">
            <p className="t-lead">No orders yet.</p>
            <p className="t-sm" style={{ color: 'var(--color-ink-soft)' }}>When you place one, it appears here with its tracking.</p>
            <div><ButtonLink to="/shop/all">Browse the collection</ButtonLink></div>
          </div>
        ) : (
          <ul className="stack-sm">
            {q.data!.map((o) => (
              <li key={o.id}>
                <Link to={`/account/orders/${o.id}`} className="card card-bordered card-pad account-card order-row">
                  <div className="order-row__thumbs" aria-hidden="true">
                    {o.lines.slice(0, 3).map((l) => (
                      <div key={l.id} className="media media-product">
                        <img src={asset(l.image ?? '/img/cat-new.svg')} alt="" loading="lazy" onError={(e) => {
                          const img = e.currentTarget;
                          if (!img.dataset.fallback) { img.dataset.fallback = '1'; img.src = asset('/img/cat-new.svg'); }
                        }} />
                      </div>
                    ))}
                  </div>
                  <div className="stack-xs" style={{ minWidth: 0 }}>
                    <p className="t-sm" style={{ color: 'var(--color-ink)' }}>Order {o.number}</p>
                    <p className="t-meta">
                      {formatDate(o.placedAt)} · {o.pieces} piece{o.pieces === 1 ? '' : 's'} · {inrExact(o.total)}
                    </p>
                  </div>
                  <span className="badge">{ORDER_STATUS_LABEL[o.status]}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
    </div>
  );
}
