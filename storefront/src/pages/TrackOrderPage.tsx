import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { API_ENABLED } from '@/lib/config';
import { useQuery } from '@/lib/useQuery';
import { emailError } from '@/lib/validation';
import { getGuestOrder, getGuestTracking } from '@/api/orders';
import { errorText } from '@/api/client';
import { useAuth } from '@/store/auth';
import type { Order, ShipmentTrack } from '@/data/types';
import { Field } from '@/components/account/Field';
import { Button } from '@/components/primitives/Button';
import { Notice } from '@/components/primitives/States';
import { OrderView } from '@/components/order/OrderView';
import { TrackingTimeline } from '@/components/order/TrackingTimeline';
import { PayNow } from '@/components/order/PayNow';
import { PreviewNotice } from '@/components/account/RequireAuth';

/* "Where is my order" for guest checkouts (FR-1.2 / FR-9.3).

   The API needs the order number AND the email it was placed with, and answers
   a wrong pair exactly as it answers an unknown number — so this page says the
   same thing for both, and never hints which half was wrong. A signed-in
   customer's orders live on their account instead.

   Once found, the order and its tracking are read under `me:order:guest:` /
   `me:tracking:guest:` keys, which live refresh re-reads whenever the atelier
   saves anything — so a page left open moves to "Delivered" with the order
   instead of freezing at the status it had when it was looked up. */
export function TrackOrderPage() {
  const [params] = useSearchParams();
  const user = useAuth((s) => s.user);
  const [number, setNumber] = useState(params.get('order') ?? '');
  const [email, setEmail] = useState(params.get('email') ?? '');
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [found, setFound] = useState<{ number: string; email: string; order: Order; tracking: ShipmentTrack[] } | null>(null);

  const errors = {
    number: number.trim() ? '' : 'Enter your order number.',
    email: emailError(email),
  };

  const look = async () => {
    setBusy(true);
    setError('');
    try {
      const order = await getGuestOrder(number, email);
      const tracking = order.status === 'cancelled' ? [] : await getGuestTracking(number, email).catch(() => []);
      setFound({ number: order.number, email, order, tracking });
    } catch (e) {
      setFound(null);
      setError((e as { status?: number }).status === 404
        ? 'We could not find an order with that number and email. Check both match your confirmation email.'
        : errorText(e));
    } finally {
      setBusy(false);
    }
  };

  // Arriving from the confirmation page with both filled in: look it up at once.
  useEffect(() => {
    if (API_ENABLED && params.get('order') && params.get('email') && !emailError(params.get('email') ?? '')) void look();
    // Only on arrival.
  }, []);

  const liveOrder = useQuery<Order>(
    found ? `me:order:guest:${found.number}` : null,
    () => getGuestOrder(found!.number, found!.email),
    { ttl: 30_000, initial: found?.order },
  );
  const order = liveOrder.data ?? found?.order;
  const liveTracking = useQuery<ShipmentTrack[]>(
    found && order?.status !== 'cancelled' ? `me:tracking:guest:${found.number}` : null,
    () => getGuestTracking(found!.number, found!.email).catch(() => []),
    { ttl: 30_000, initial: found?.tracking },
  );
  const tracking = liveTracking.data ?? found?.tracking ?? [];

  if (!API_ENABLED) return <PreviewNotice />;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    if (errors.number || errors.email) return;
    void look();
  };

  return (
    <section className="container section-lg">
      <header className="stack-sm" style={{ marginBottom: 'clamp(1.5rem, 4vw, 2.5rem)' }}>
        <p className="eyebrow">Orders</p>
        <h1 className="t-display">Track an order</h1>
        <p className="t-lead measure">
          Enter the order number from your confirmation email and the email you ordered with.
          {user && <> Signed in? Your orders are in <Link className="link" to="/account/orders">your account</Link>.</>}
        </p>
      </header>

      {!found || !order ? (
        <form className="stack-md account-form" onSubmit={submit} noValidate>
          {error && <Notice tone="error">{error}</Notice>}
          <Field id="tr-number" label="Order number" placeholder="RVT-20261007-AB12C" maxLength={30} autoComplete="off"
                 value={number} onChange={(e) => setNumber(e.target.value)} error={submitted ? errors.number : ''} />
          <Field id="tr-email" label="Email" type="email" autoComplete="email" maxLength={191}
                 value={email} onChange={(e) => setEmail(e.target.value)} error={submitted ? errors.email : ''} />
          <div><Button type="submit" disabled={busy}>{busy ? 'Looking…' : 'Find my order'}</Button></div>
        </form>
      ) : (
        <div className="stack-lg">
          <button type="button" className="eyebrow link-quiet" onClick={() => setFound(null)}>Look up another order</button>
          {order.canPay && (
            <div className="stack-sm">
              <Notice tone="info">
                This order is waiting for its online payment. It is confirmed, and the atelier starts, once the payment comes through.
              </Notice>
              <PayNow order={order} guestEmail={email.trim()} onDone={(r) => {
                if (r.kind === 'paid' || r.kind === 'processing') { liveOrder.reload(); liveTracking.reload(); }
              }} />
            </div>
          )}
          <OrderView order={order}
                     tracking={order.status === 'cancelled' ? undefined : <TrackingTimeline shipments={tracking} />} />
          {/* Exchange requests are tied to an account (they need a signed-in owner);
              a guest is pointed to the atelier instead, never to a refund. */}
          {order.status === 'delivered' || order.status === 'exchange'
            ? <p className="t-meta">Something not right? We exchange rather than refund — <Link className="link" to="/contact">contact the atelier</Link> with your order number and we will arrange it.</p>
            : <p className="t-meta">Need to change something? <Link className="link" to="/contact">Contact the atelier</Link> with your order number.</p>}
        </div>
      )}
    </section>
  );
}
