import type { OrderStatus } from '@/data/types';
import { ORDER_STATUS_LABEL, ORDER_STEPS } from '@/lib/orders';
import { cx } from '@/lib/utils';

/* Where an order is on its way to the customer. Cancelled, held and exchanged
   orders are off the forward path, so they get a sentence instead of steps
   that would suggest progress. */
export function OrderProgress({ status, reason }: { status: OrderStatus; reason: string | null }) {
  if (status === 'cancelled' || status === 'hold' || status === 'exchange') {
    return (
      <div className={cx('notice', status === 'cancelled' ? 'notice-error' : 'notice-info')}>
        <strong>{ORDER_STATUS_LABEL[status]}.</strong>{' '}
        {reason || (status === 'hold'
          ? 'We have paused this order and will be in touch.'
          : status === 'exchange'
            ? 'We are arranging your exchange.'
            : 'Nothing will be charged or sent.')}
      </div>
    );
  }

  const current = ORDER_STEPS.indexOf(status);
  return (
    <ol className="order-steps" aria-label="Order progress">
      {ORDER_STEPS.map((step, i) => (
        <li key={step} className={cx(i < current && 'is-done', i === current && 'is-current')}
            aria-current={i === current ? 'step' : undefined}>
          <span className="order-steps__dot" aria-hidden="true" />
          <span className="order-steps__label">{ORDER_STATUS_LABEL[step]}</span>
        </li>
      ))}
    </ol>
  );
}
