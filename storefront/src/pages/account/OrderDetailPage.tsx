import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery, setQueryData, invalidateQueries } from '@/lib/useQuery';
import { cancelOrder, getOrder, getTracking, openInvoice, reorder, type ReorderResult } from '@/api/orders';
import { errorText } from '@/api/client';
import { refreshBag } from '@/lib/bag';
import { downloadDocumentPdf, printDocument } from '@/lib/documents';
import { useCart } from '@/store/cart';
import type { Order } from '@/data/types';
import { OrderView } from '@/components/order/OrderView';
import { TrackingTimeline } from '@/components/order/TrackingTimeline';
import { PayNow } from '@/components/order/PayNow';
import { ExchangePanel } from '@/components/order/ExchangePanel';
import { Button } from '@/components/primitives/Button';
import { LoadError, Notice, Spinner } from '@/components/primitives/States';
import { IconLeft } from '@/components/primitives/Icon';

/* One of the signed-in customer's orders: progress, pieces, tracking, the
   invoice, cancel (while still `placed`), order-again and — for an online
   order whose payment did not complete — pay now. */
export function OrderDetailPage() {
  const { id = '' } = useParams();
  const key = `me:order:${id}`;
  const q = useQuery(key, () => getOrder(id), { ttl: 30_000 });
  const order = q.data;
  /* Tracking only once there is something to track; before dispatch it is an
     empty list, which the timeline explains. */
  const tracking = useQuery(order && order.status !== 'cancelled' ? `me:tracking:${id}` : null, () => getTracking(id), { ttl: 60_000 });

  const [busy, setBusy] = useState<'cancel' | 'invoice' | 'print' | 'pdf' | 'reorder' | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [reordered, setReordered] = useState<ReorderResult | null>(null);

  const act = async (kind: 'cancel' | 'invoice' | 'print' | 'pdf' | 'reorder') => {
    if (!order) return;
    setBusy(kind);
    setError('');
    setMessage('');
    try {
      if (kind === 'cancel') {
        const next = await cancelOrder(order.id);
        setQueryData<Order>(key, () => next);
        invalidateQueries('me:orders');
        setConfirmCancel(false);
        setMessage('Your order is cancelled. Nothing will be charged or sent.');
      } else if (kind === 'invoice') {
        await openInvoice(order.id, order.number);
      } else if (kind === 'print') {
        await printDocument(`/orders/${order.id}/invoice`);
      } else if (kind === 'pdf') {
        await downloadDocumentPdf(`/orders/${order.id}/invoice`, `invoice-${order.number}`);
      } else {
        const result = await reorder(order.id);
        setReordered(result);
        await refreshBag();
        if (result.addedCount > 0) useCart.getState().setOpen(true);
      }
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="stack-lg">
      <Link to="/account/orders" className="eyebrow link-quiet cluster" style={{ gap: '0.5rem', color: 'var(--color-ink)' }}>
        <IconLeft size={15} /> All orders
      </Link>

      {q.loading ? <Spinner label="Loading the order" />
        : q.error ? <LoadError error={q.error} onRetry={q.reload} title="This order did not load" />
        : order && (
          <>
            {message && <Notice tone="success">{message}</Notice>}
            {error && <Notice tone="error">{error}</Notice>}
            {reordered && (
              <Notice tone={reordered.skipped.length ? 'info' : 'success'}>
                {reordered.addedCount > 0
                  ? `${reordered.addedCount} piece${reordered.addedCount === 1 ? '' : 's'} added to your bag at today's prices.`
                  : 'Nothing could be added to your bag.'}
                {[...reordered.skipped.map((s) => `${s.productName}: ${s.reason}`), ...reordered.notes.map((n) => `${n.productName}: ${n.note}`)]
                  .map((line) => <span key={line} style={{ display: 'block' }}>{line}</span>)}
              </Notice>
            )}

            {order.canPay && (
              <Notice tone="info">
                This order is waiting for its online payment. It is confirmed, and the atelier starts, once the payment comes through.
              </Notice>
            )}
            {order.canPay && (
              <PayNow order={order} onDone={(r) => {
                if (r.kind === 'paid' || r.kind === 'processing') {
                  q.reload();
                  invalidateQueries('me:orders');
                }
              }} />
            )}

            <OrderView
              order={order}
              actions={
                <>
                  <Button size="sm" variant="secondary" disabled={busy !== null} onClick={() => void act('invoice')}>
                    {busy === 'invoice' ? 'Opening…' : 'View invoice'}
                  </Button>
                  <Button size="sm" variant="secondary" disabled={busy !== null} onClick={() => void act('print')}>
                    {busy === 'print' ? 'Preparing…' : 'Print invoice'}
                  </Button>
                  <Button size="sm" variant="secondary" disabled={busy !== null} onClick={() => void act('pdf')}>
                    {busy === 'pdf' ? 'Making PDF…' : 'Invoice PDF'}
                  </Button>
                  <Button size="sm" variant="secondary" disabled={busy !== null} onClick={() => void act('reorder')}>
                    {busy === 'reorder' ? 'Adding…' : 'Order again'}
                  </Button>
                  {order.canCancel && (confirmCancel ? (
                    <span className="cluster" style={{ gap: '0.75rem' }}>
                      <span className="t-sm">Cancel this order?</span>
                      <button className="t-sm link" disabled={busy !== null} onClick={() => void act('cancel')}>
                        {busy === 'cancel' ? 'Cancelling…' : 'Yes, cancel'}
                      </button>
                      <button className="t-sm link-quiet" disabled={busy !== null} onClick={() => setConfirmCancel(false)}>Keep it</button>
                    </span>
                  ) : (
                    <Button size="sm" variant="ghost" disabled={busy !== null} onClick={() => setConfirmCancel(true)}>Cancel order</Button>
                  ))}
                </>
              }
              tracking={order.status === 'cancelled' ? undefined
                : tracking.loading ? <Spinner label="Loading tracking" />
                : tracking.error ? <LoadError error={tracking.error} onRetry={tracking.reload} title="Tracking did not load" />
                : <TrackingTimeline shipments={tracking.data ?? []} />}
            />
            <ExchangePanel order={order} />
            {!order.canCancel && order.status !== 'cancelled' && order.status !== 'delivered' && (
              <p className="t-meta">
                Need to change or cancel this order? It is already being made — <Link className="link" to="/contact">contact the atelier</Link>.
              </p>
            )}
          </>
        )}
    </div>
  );
}
