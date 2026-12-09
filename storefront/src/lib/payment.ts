import { createRazorpayOrder, getPaymentStatus, verifyRazorpayPayment, type PaymentProof } from '@/api/orders';
import type { ApiRazorpayOrder } from '@/api/types';
import { errorText } from '@/api/client';

/* Online payment through Razorpay Standard Web Checkout (M2).

   The order already exists (placed, stock held, payment pending) before this
   runs. POST /create-order fixes the amount on the server from the order row;
   the browser only opens Razorpay's own window for that Razorpay order, then
   hands the handler's three signed fields to POST /verify-payment, which
   checks the signature (server-side only) AND re-reads the payment from
   Razorpay before calling the order paid. Success is shown only after that.
   If this tab closes halfway, GET /order-status (or the webhook) settles it.

   Card numbers, UPI handles and bank logins are typed into Razorpay's frame,
   never into this site, and the key secret never reaches this bundle — the
   publishable key id arrives in the /create-order response. */

const CHECKOUT_JS = 'https://checkout.razorpay.com/v1/checkout.js';

export type PaymentResult =
  /** the API has confirmed the money */
  | { kind: 'paid' }
  /** Razorpay said paid but the API could not confirm it yet — never tell this customer it failed */
  | { kind: 'processing' }
  /** closed the window without paying — cancelled, not an error */
  | { kind: 'dismissed' }
  /** declined, or payment could not be started */
  | { kind: 'failed'; message: string };

interface RazorpayFailure { error?: { description?: string; reason?: string } }
interface RazorpayInstance {
  open(): void;
  on(event: 'payment.failed', handler: (r: RazorpayFailure) => void): void;
}
type RazorpayCtor = new (options: Record<string, unknown>) => RazorpayInstance;

let loading: Promise<RazorpayCtor> | null = null;

/* Injected on first use only, from Razorpay's CDN (never bundled) — a page
   that never pays never contacts Razorpay. The modal opens only once the
   script has loaded; a failed load is forgotten so the next click retries. */
function loadCheckout(): Promise<RazorpayCtor> {
  const existing = (window as unknown as { Razorpay?: RazorpayCtor }).Razorpay;
  if (existing) return Promise.resolve(existing);
  loading ??= new Promise<RazorpayCtor>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = CHECKOUT_JS;
    script.async = true;
    script.onload = () => {
      const ctor = (window as unknown as { Razorpay?: RazorpayCtor }).Razorpay;
      if (ctor) resolve(ctor);
      else reject(new Error('missing'));
    };
    script.onerror = () => reject(new Error('blocked'));
    document.head.appendChild(script);
  }).catch((e: unknown) => {
    loading = null;
    document.querySelector(`script[src="${CHECKOUT_JS}"]`)?.remove();
    throw e;
  });
  return loading;
}

function brandColour() {
  try {
    return getComputedStyle(document.documentElement).getPropertyValue('--color-brand').trim() || '#0B2312';
  } catch {
    return '#0B2312';
  }
}

/* Opens Razorpay's window and settles with what the customer did there.
   `payment.failed` shows Razorpay's error.description and, with retry on,
   keeps the window open for another attempt on the same order — so a failure
   is reported (never verified) only once the customer closes the window. */
function openCheckout(Razorpay: RazorpayCtor, order: ApiRazorpayOrder, internalOrderId: string) {
  return new Promise<{ kind: 'proof'; proof: PaymentProof } | { kind: 'dismissed'; lastError: string }>((resolve) => {
    let lastError = '';
    const rzp = new Razorpay({
      key: order.key_id,
      order_id: order.order_id,
      amount: order.amount,
      currency: order.currency,
      name: order.name || 'Rivaayat',
      description: order.description ?? '',
      prefill: {
        name: order.prefill?.name ?? '',
        email: order.prefill?.email ?? '',
        contact: order.prefill?.contact ?? '',
      },
      notes: { order_id: internalOrderId },
      theme: { color: brandColour() },
      retry: { enabled: true },
      handler: (r: PaymentProof) => resolve({
        kind: 'proof',
        proof: {
          razorpay_payment_id: r.razorpay_payment_id,
          razorpay_order_id: r.razorpay_order_id,
          razorpay_signature: r.razorpay_signature,
        },
      }),
      modal: {
        ondismiss: () => resolve({ kind: 'dismissed', lastError }),
        // Closing by accident mid-payment is worse than one extra click.
        confirm_close: true,
      },
    });
    rzp.on('payment.failed', (r) => {
      lastError = r.error?.description || 'The payment did not go through.';
    });
    rzp.open();
  });
}

/** Pays an existing order online. `guestEmail` only for an order placed without an account. */
export async function payOnline(orderId: string, guestEmail?: string): Promise<PaymentResult> {
  let order: ApiRazorpayOrder;
  try {
    order = await createRazorpayOrder(orderId, guestEmail);
  } catch (e) {
    // The modal is not opened when /create-order fails.
    return { kind: 'failed', message: errorText(e) };
  }
  if (!order?.key_id || !order.order_id || !(order.amount >= 100)) {
    return { kind: 'failed', message: 'Online payment is not available right now. Please try again later or contact us.' };
  }

  let Razorpay: RazorpayCtor;
  try {
    Razorpay = await loadCheckout();
  } catch {
    return { kind: 'failed', message: 'The payment window could not load. Check your connection (or an ad blocker) and try again.' };
  }

  const outcome = await openCheckout(Razorpay, order, orderId);
  if (outcome.kind === 'dismissed') {
    return outcome.lastError ? { kind: 'failed', message: outcome.lastError } : { kind: 'dismissed' };
  }

  /* Razorpay says paid. From here a lost or refused answer must read as
     "confirming", never as "failed": money may well have moved, and offering
     "pay again" could charge twice. The status fallback is asked once. */
  try {
    const verdict = await verifyRazorpayPayment(outcome.proof);
    if (verdict.status === 'paid') return { kind: 'paid' };
    if (verdict.status === 'failed') return { kind: 'failed', message: 'The bank declined the payment.' };
  } catch {
    /* fall through to the status check */
  }
  try {
    const status = await getPaymentStatus(orderId, guestEmail);
    if (status.paymentStatus === 'paid') return { kind: 'paid' };
  } catch {
    /* still confirming */
  }
  return { kind: 'processing' };
}
