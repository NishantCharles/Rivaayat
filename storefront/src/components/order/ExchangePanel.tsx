import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, setQueryData } from '@/lib/useQuery';
import { listExchanges, requestExchange } from '@/api/exchanges';
import { errorText } from '@/api/client';
import { exchangeReasonError } from '@/lib/validation';
import { formatDate } from '@/lib/utils';
import type { ExchangeRequest, ExchangeStatus, Order } from '@/data/types';
import { Button } from '@/components/primitives/Button';
import { Notice, Spinner } from '@/components/primitives/States';

const STATUS_LABEL: Record<ExchangeStatus, string> = {
  pending: 'Received — being reviewed',
  approved: 'Approved',
  rejected: 'Not approved',
  completed: 'Exchanged',
};

/* A piece already has an exchange in hand unless the last one was declined. */
const OPEN: ExchangeStatus[] = ['pending', 'approved', 'completed'];

/* Exchanges on one delivered order (M3 exchange-only policy, SRS FR-10.1).

   Rivaayat never offers money back (FR-10.2): the only remedy after delivery
   is an exchange, and this is where a customer asks for one, piece by piece,
   and sees what the atelier decided. Whether the form shows comes from the
   order's own `exchange` window, which the API computes with the same rule it
   enforces — so the form never offers a request the server would refuse. */
export function ExchangePanel({ order }: { order: Order }) {
  const relevant = order.status === 'delivered' || order.status === 'exchange';
  const key = `me:exchanges:${order.id}`;
  const q = useQuery(relevant ? key : null, () => listExchanges(order.id), { ttl: 30_000 });
  const requests = q.data ?? [];

  const [lineId, setLineId] = useState('');
  const [reason, setReason] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);

  if (!relevant) return null;

  const taken = new Set(requests.filter((r) => OPEN.includes(r.status)).map((r) => r.orderLineId));
  const available = order.lines.filter((l) => !taken.has(l.id));
  const chosen = available.some((l) => l.id === lineId) ? lineId : available.length === 1 ? available[0].id : '';
  const reasonErr = submitted ? exchangeReasonError(reason) : '';
  const lineErr = submitted && !chosen ? 'Choose the piece you would like to exchange.' : '';

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    setError('');
    if (!chosen || exchangeReasonError(reason)) return;
    setBusy(true);
    try {
      const created = await requestExchange({ orderId: order.id, orderLineId: chosen, reason });
      setQueryData<ExchangeRequest[]>(key, (prev) => [created, ...(prev ?? [])]);
      setReason('');
      setLineId('');
      setSubmitted(false);
      setSent(true);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="stack-md" aria-labelledby="exchange-title" style={{ borderTop: 'var(--hairline) solid var(--color-line)', paddingTop: '1.5rem' }}>
      <div className="stack-xs">
        <h2 id="exchange-title" className="t-h4">Exchange a piece</h2>
        <p className="t-sm" style={{ color: 'var(--color-ink-soft)' }}>
          Rivaayat is exchange-only: if something is not right, we remake or replace it rather than refund it.
          {order.exchange.closesAt && order.exchange.open && <> You can ask until {formatDate(order.exchange.closesAt)}.</>}
          {' '}<Link className="link" to="/returns">How exchanges work</Link>
        </p>
      </div>

      {sent && <Notice tone="success">Your request is with the atelier. We have emailed you a copy and will write again with our decision.</Notice>}

      {requests.length > 0 && (
        <ul className="stack-sm" aria-label="Your exchange requests">
          {requests.map((r) => (
            <li key={r.id} className="stack-xs" style={{ border: 'var(--hairline) solid var(--color-line)', padding: '1rem 1.1rem' }}>
              <div className="cluster" style={{ justifyContent: 'space-between', gap: '0.5rem' }}>
                <span className="t-sm" style={{ color: 'var(--color-ink)' }}>
                  {r.title}{r.custom ? ' · made to measure' : r.size ? ` · ${r.size}` : ''}
                </span>
                <span className="eyebrow">{STATUS_LABEL[r.status]}</span>
              </div>
              <p className="t-meta">Requested {formatDate(r.requestedAt)}{r.resolvedAt ? ` · decided ${formatDate(r.resolvedAt)}` : ''}</p>
              <p className="t-sm" style={{ whiteSpace: 'pre-wrap' }}>{r.reason}</p>
              {r.note && <p className="t-sm" style={{ whiteSpace: 'pre-wrap', color: 'var(--color-ink)' }}><strong>From the atelier:</strong> {r.note}</p>}
            </li>
          ))}
        </ul>
      )}
      {q.error ? <Notice tone="error">Your exchange requests did not load. {errorText(q.error)}</Notice> : null}

      {!order.exchange.open ? (
        order.exchange.reason && <p className="t-meta">{order.exchange.reason}</p>
      ) : !q.data ? (
        /* Until the existing requests are known the form would offer pieces
           that already have one open, and the server would refuse them. */
        q.error ? null : <Spinner label="Checking your exchange requests" />
      ) : available.length === 0 ? (
        requests.length > 0 && <p className="t-meta">Every piece in this order already has an exchange request.</p>
      ) : (
        <form className="stack-md" onSubmit={(e) => void submit(e)} noValidate>
          {error && <Notice tone="error">{error}</Notice>}
          <fieldset className="stack-xs" style={{ border: 0, padding: 0, margin: 0 }}>
            <legend className="field-label">Which piece?</legend>
            <div className="choice-list" role="radiogroup" aria-describedby={lineErr ? 'exchange-line-error' : undefined}>
              {available.map((l) => (
                <label key={l.id} className="choice" data-selected={chosen === l.id || undefined}>
                  <input type="radio" className="radio" name="exchange-line" value={l.id} checked={chosen === l.id} onChange={() => setLineId(l.id)} />
                  <span>
                    <span className="t-sm" style={{ color: 'var(--color-ink)' }}>{l.title}</span>
                    <span className="t-meta">{[l.custom ? 'Made to measure' : l.size && `Size ${l.size}`, l.colour, l.qty > 1 ? `× ${l.qty}` : ''].filter(Boolean).join(' · ')}</span>
                  </span>
                </label>
              ))}
            </div>
            {lineErr && <p id="exchange-line-error" className="field-error">{lineErr}</p>}
          </fieldset>
          <div>
            <label className="field-label" htmlFor="exchange-reason">What would you like changed?</label>
            <textarea
              id="exchange-reason"
              className="textarea"
              maxLength={1000}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              aria-invalid={!!reasonErr || undefined}
              aria-describedby={reasonErr ? 'exchange-reason-error' : 'exchange-reason-hint'}
              placeholder="e.g. The shoulders are tight — could it be let out, or exchanged for a size L?"
            />
            {reasonErr
              ? <p id="exchange-reason-error" className="field-error">{reasonErr}</p>
              : <p id="exchange-reason-hint" className="field-hint">The size or fit you need, or what is wrong with the piece.</p>}
          </div>
          <div>
            <Button type="submit" disabled={busy}>{busy ? 'Sending…' : 'Request exchange'}</Button>
          </div>
        </form>
      )}
    </section>
  );
}
