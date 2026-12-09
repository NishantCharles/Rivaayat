import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { Order } from '@/data/types';
import { formatDate, inrExact } from '@/lib/utils';
import { asset } from '@/lib/image';
import { ORDER_STATUS_LABEL, PAYMENT_LABEL, PAYMENT_STATUS_LABEL } from '@/lib/orders';
import { OrderProgress } from './OrderProgress';
import { OrderTotals } from './OrderTotals';

/* One order, as the customer sees it — on their account, on the guest lookup
   page and right after checkout. Actions (cancel, invoice, reorder) and the
   tracking timeline are passed in, because which of them apply depends on who
   is looking. */
export function OrderView({ order, actions, tracking }: { order: Order; actions?: ReactNode; tracking?: ReactNode }) {
  const a = order.address;
  return (
    <div className="stack-xl">
      <header className="stack-sm">
        <div className="cluster" style={{ justifyContent: 'space-between' }}>
          <h2 className="t-h3">Order {order.number}</h2>
          <span className="badge">{ORDER_STATUS_LABEL[order.status]}</span>
        </div>
        <p className="t-meta">Placed {formatDate(order.placedAt)}</p>
        {actions && <div className="cluster" style={{ gap: '0.75rem' }}>{actions}</div>}
      </header>

      <OrderProgress status={order.status} reason={order.statusReason} />

      <section className="stack-md" aria-label="Pieces">
        <h3 className="eyebrow">Pieces</h3>
        <ul className="order-lines">
          {order.lines.map((l) => (
            <li key={l.id}>
              <div className="media media-product">
                <img src={asset(l.image ?? '/img/cat-new.svg')} alt="" loading="lazy" onError={(e) => {
                  const img = e.currentTarget;
                  if (!img.dataset.fallback) { img.dataset.fallback = '1'; img.src = asset('/img/cat-new.svg'); }
                }} />
              </div>
              <div className="stack-xs">
                <div className="cluster" style={{ justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'nowrap' }}>
                  {l.slug
                    ? <Link to={`/product/${l.slug}`} className="t-sm" style={{ color: 'var(--color-ink)' }}>{l.title}</Link>
                    : <span className="t-sm" style={{ color: 'var(--color-ink)' }}>{l.title}</span>}
                  <span className="t-sm">{inrExact(l.unitPrice * l.qty)}</span>
                </div>
                <p className="t-meta">
                  {[l.colour, l.custom ? 'Made to measure' : l.size, `Qty ${l.qty}`].filter(Boolean).join(' · ')}
                </p>
                {l.custom && l.measurements.length > 0 && (
                  <details className="order-measures">
                    <summary className="t-meta link-quiet">Measurements ({l.measurements.length})</summary>
                    <dl className="measure-list">
                      {l.measurements.map((m) => (
                        <div key={m.name}><dt>{m.name}</dt><dd>{m.value} {m.unit}</dd></div>
                      ))}
                    </dl>
                  </details>
                )}
              </div>
            </li>
          ))}
        </ul>
      </section>

      <div className="order-facts">
        {a && (
          <section className="stack-xs">
            <h3 className="eyebrow">Delivering to</h3>
            <address className="t-sm" style={{ fontStyle: 'normal', lineHeight: 1.6 }}>
              {a.recipientName && <>{a.recipientName}<br /></>}
              {a.line1}<br />
              {a.line2 && <>{a.line2}<br /></>}
              {a.city}, {a.state} {a.postalCode}<br />
              {a.country}
              {a.phone && <><br />{a.phone}</>}
            </address>
          </section>
        )}
        <section className="stack-xs">
          <h3 className="eyebrow">Payment</h3>
          <p className="t-sm">
            {PAYMENT_LABEL[order.paymentMethod ?? ''] ?? 'Not recorded'}
            {order.paymentStatus && <> · {PAYMENT_STATUS_LABEL[order.paymentStatus] ?? order.paymentStatus}</>}
          </p>
        </section>
        <section className="stack-xs">
          <h3 className="eyebrow">Summary</h3>
          <OrderTotals subtotal={order.subtotal} discount={order.discount} discountLines={order.discountLines}
                       shipping={order.shipping} tax={order.tax} total={order.total} />
        </section>
      </div>

      {tracking && (
        <section className="stack-md" aria-label="Tracking">
          <h3 className="eyebrow">Tracking</h3>
          {tracking}
        </section>
      )}
    </div>
  );
}
