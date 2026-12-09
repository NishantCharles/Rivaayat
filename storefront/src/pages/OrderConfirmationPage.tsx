import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import type { Order } from '@/data/types';
import { LAST_ORDER_KEY } from '@/lib/orders';
import { API_ENABLED } from '@/lib/config';
import { invalidateQueries, setQueryData, useQuery } from '@/lib/useQuery';
import { getGuestOrder, getOrder } from '@/api/orders';
import type { PaymentResult } from '@/lib/payment';
import { OrderView } from '@/components/order/OrderView';
import { PayNow } from '@/components/order/PayNow';
import { ButtonLink } from '@/components/primitives/Button';
import { IconCheck } from '@/components/primitives/Icon';

interface LastOrder {
  order: Order;
  email: string;
  guest: boolean;
  /** how the payment attempt made from checkout ended (online orders only) */
  payment?: PaymentResult;
}

function readLastOrder(): LastOrder | null {
  try {
    const raw = sessionStorage.getItem(LAST_ORDER_KEY);
    const parsed = raw ? (JSON.parse(raw) as LastOrder) : null;
    return parsed?.order?.number ? parsed : null;
  } catch {
    return null;
  }
}

function saveLastOrder(last: LastOrder) {
  try { sessionStorage.setItem(LAST_ORDER_KEY, JSON.stringify(last)); } catch { /* private mode */ }
}

/* Straight after checkout. The order arrives from the checkout response
   (sessionStorage, this tab only) — a guest has no account to read it from, and
   this is their only view of it until the confirmation email lands.

   An online order whose payment did not complete is still placed and held; the
   page says so and offers to pay, rather than pretending it is confirmed.

   That snapshot is only the first paint. The page stays open while the atelier
   works, so in API mode it also reads the order itself — under a `me:order:`
   key, which live refresh re-reads whenever an admin saves anything — and the
   status follows the admin ("Confirmed") instead of freezing at "Order
   placed". If the read fails (signed out since, offline) the snapshot stands. */
export function OrderConfirmationPage() {
  const [last, setLast] = useState(readLastOrder);
  const liveKey = API_ENABLED && last
    ? last.guest ? `me:order:guest:${last.order.number}` : `me:order:${last.order.id}`
    : null;
  const live = useQuery<Order>(
    liveKey,
    () => (last!.guest ? getGuestOrder(last!.order.number, last!.email) : getOrder(last!.order.id)),
    { ttl: 30_000 },
  );
  if (!last) return <Navigate to="/" replace />;
  const { email, guest } = last;
  const order = live.data ?? last.order;
  const awaitingPayment = order.paymentMethod === 'online' && order.paymentStatus !== 'success';

  const onPaid = (result: PaymentResult) => {
    const next: LastOrder = result.kind === 'paid'
      ? {
        ...last,
        payment: result,
        order: { ...order, paymentStatus: 'success', status: order.status === 'placed' ? 'confirmed' : order.status, canPay: false, canCancel: false },
      }
      : { ...last, payment: result };
    saveLastOrder(next);
    setLast(next);
    if (liveKey) {
      /* Show the settled order at once (a stale live copy would otherwise put
         "needs paying" back until the re-read lands), then re-read it. */
      if (result.kind === 'paid') setQueryData<Order>(liveKey, () => next.order);
      invalidateQueries(liveKey);
    }
    invalidateQueries('me:orders');
  };

  const links = (
    <div className="cluster" style={{ gap: '0.75rem' }}>
      {guest
        ? <ButtonLink to={`/orders/track?order=${encodeURIComponent(order.number)}&email=${encodeURIComponent(email)}`} variant="secondary">Track this order</ButtonLink>
        : <ButtonLink to={`/account/orders/${order.id}`} variant="secondary">View in your account</ButtonLink>}
      <ButtonLink to="/shop/all" variant="ghost">Continue shopping</ButtonLink>
    </div>
  );

  return (
    <section className="container section-lg">
      {awaitingPayment ? (
        <header className="confirmation stack-sm">
          <p className="eyebrow">Payment pending</p>
          <h1 className="t-display">Your order is placed — it needs paying.</h1>
          <p className="t-lead measure">
            Order <strong>{order.number}</strong> is held for you. It is confirmed, and the atelier starts, once the
            payment comes through.
          </p>
          <PayNow order={order} guestEmail={guest ? email : undefined} onDone={onPaid} initial={last.payment} size="lg" />
          {links}
          <p className="t-meta">
            You can also pay later from {guest ? <Link className="link" to="/orders/track">Track an order</Link> : <Link className="link" to={`/account/orders/${order.id}`}>your account</Link>}.
          </p>
        </header>
      ) : (
        <header className="confirmation stack-sm">
          <span className="confirmation__mark" aria-hidden="true"><IconCheck size={22} /></span>
          <p className="eyebrow">Thank you</p>
          <h1 className="t-display">{order.paymentMethod === 'online' ? 'Paid — your order is confirmed.' : 'Your order is placed.'}</h1>
          <p className="t-lead measure">
            Order <strong>{order.number}</strong> is with the atelier. A confirmation is on its way to <strong>{email}</strong>
            {order.lines.some((l) => l.custom) ? ', and a cutter will check your measurements before anything is cut.' : '.'}
          </p>
          {links}
          {guest && (
            <p className="t-meta">
              Keep your order number. To follow it later, use <Link className="link" to="/orders/track">Track an order</Link> with the
              same email.
            </p>
          )}
        </header>
      )}

      <div className="confirmation__order">
        <OrderView order={order} />
      </div>
    </section>
  );
}
