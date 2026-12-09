import { useState } from 'react';
import type { Order } from '@/data/types';
import { payOnline, type PaymentResult } from '@/lib/payment';
import { inr } from '@/lib/utils';
import { Button } from '@/components/primitives/Button';
import { Notice } from '@/components/primitives/States';

/* What a payment attempt left behind, in the customer's words. `paid` has no
   message: the page around it changes instead. */
export function PaymentOutcome({ result }: { result: PaymentResult | null }) {
  if (!result || result.kind === 'paid') return null;
  if (result.kind === 'processing') {
    return (
      <Notice tone="info">
        Razorpay has your payment and we are confirming it with them. This usually takes a minute — refresh
        the page shortly. If it still shows unpaid, contact us with your order number before paying again.
      </Notice>
    );
  }
  if (result.kind === 'dismissed') {
    return <Notice tone="info">The payment window was closed before paying. Your order is held — pay whenever you are ready.</Notice>;
  }
  return <Notice tone="error">{result.message} Your order is held; you can try again.</Notice>;
}

/* "Pay now" for an online order still waiting for its money — on the
   confirmation page, the account order page and the guest lookup. The API
   re-checks that the order is payable; `order.canPay` only decides whether the
   button is offered. */
export function PayNow({ order, guestEmail, onDone, initial = null, size = 'md' }: {
  order: Order;
  /** for an order placed without an account */
  guestEmail?: string;
  /** after every attempt — the caller re-reads the order on `paid` / `processing` */
  onDone: (result: PaymentResult) => void;
  /** an attempt already made elsewhere (checkout), shown until the next one */
  initial?: PaymentResult | null;
  size?: 'sm' | 'md' | 'lg';
}) {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<PaymentResult | null>(initial);

  const pay = async () => {
    setBusy(true);
    setResult(null);
    const r = await payOnline(order.id, guestEmail);
    setResult(r);
    setBusy(false);
    onDone(r);
  };

  return (
    <div className="stack-sm">
      <PaymentOutcome result={result} />
      {result?.kind !== 'processing' && (
        <div>
          <Button size={size} onClick={() => void pay()} disabled={busy}>
            {busy ? 'Opening payment…' : `Pay ${inr(Math.round(order.total))} now`}
          </Button>
        </div>
      )}
    </div>
  );
}
