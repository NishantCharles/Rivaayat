import { api, fetchDocument } from './client';
import { orderFromApi, quoteFromApi, trackingFromApi } from './mappers';
import type {
  ApiOrder, ApiPaymentStatus, ApiPaymentVerdict, ApiPublicSettings, ApiQuote, ApiRazorpayOrder, ApiShippingZone, ApiTracking, ApiPage,
} from './types';
import type { Order, PriceQuote, ShipmentTrack } from '@/data/types';

/* Checkout, order history and tracking (M2). Every customer read is scoped
   server-side to the token's user; a guest reads their own order only with the
   order number AND the email it was placed with. */

const tokenHeader = (token: string | null): Record<string, string> | undefined =>
  token ? { 'X-Cart-Token': token } : undefined;

// ── Checkout ──────────────────────────────────────────────────────────────

export interface QuoteInput {
  /** a member's saved address */
  addressId?: string;
  /** a guest's destination — country decides the shipping zone, the PIN a live courier rate */
  country?: string;
  postalCode?: string;
  voucherCode?: string;
}

/** The same calculation checkout charges, so the summary can never disagree with the order. */
export async function quote(cartToken: string | null, input: QuoteInput): Promise<PriceQuote> {
  return quoteFromApi(await api<ApiQuote>('/orders/quote', { method: 'POST', body: input, headers: tokenHeader(cartToken) }));
}

export interface GuestAddressInput {
  recipientName: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
}

export type CheckoutInput =
  | { kind: 'member'; addressId: string; recipientName: string; recipientPhone: string; voucherCode?: string }
  | { kind: 'guest'; guestEmail: string; guestPhone: string; shippingAddress: GuestAddressInput; voucherCode?: string };

/** `online` is paid through Razorpay after the order exists; the API refuses it while online payment is off. */
export type PaymentChoice = 'cod' | 'online';

export async function placeOrder(cartToken: string | null, input: CheckoutInput, paymentMethod: PaymentChoice = 'cod'): Promise<Order> {
  const body = input.kind === 'member'
    ? { addressId: input.addressId, recipientName: input.recipientName, recipientPhone: input.recipientPhone, paymentMethod, voucherCode: input.voucherCode }
    : { guestEmail: input.guestEmail, guestPhone: input.guestPhone, shippingAddress: input.shippingAddress, paymentMethod, voucherCode: input.voucherCode };
  return orderFromApi(await api<ApiOrder>('/orders/checkout', { method: 'POST', body, headers: tokenHeader(cartToken) }));
}

// ── Online payment ────────────────────────────────────────────────────────

/* Razorpay Standard Checkout: POST /create-order → modal → POST /verify-payment,
   with GET /order-status/:id as the fallback when the answer is lost.

   A member is identified by their token; a guest by the email the order was
   placed with, sent WITHOUT a token so the API matches it as a guest order.
   The amount is never sent: the API charges what the order row says. */
export const createRazorpayOrder = (orderId: string, guestEmail?: string) =>
  api<ApiRazorpayOrder>('/create-order', {
    method: 'POST', auth: !guestEmail, body: guestEmail ? { orderId, email: guestEmail.trim() } : { orderId },
  });

/** Exactly the three fields Razorpay's handler receives. */
export interface PaymentProof {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}

/* The signature itself proves the payment, so no token is needed here; the
   API finds the order by the Razorpay order id it stored. */
export const verifyRazorpayPayment = (proof: PaymentProof) =>
  api<ApiPaymentVerdict>('/verify-payment', { method: 'POST', auth: false, body: proof });

export const getPaymentStatus = (orderId: string, guestEmail?: string) =>
  api<ApiPaymentStatus>(`/order-status/${encodeURIComponent(orderId)}`, {
    auth: !guestEmail, query: guestEmail ? { email: guestEmail.trim() } : undefined, noStore: true,
  });

// ── The signed-in customer's orders ───────────────────────────────────────

/* `noStore`: the status moves on the admin's side, and live refresh must read
   today's answer, never one the browser kept. */
export const listOrders = async (): Promise<Order[]> => (await api<ApiOrder[]>('/orders', { noStore: true })).map(orderFromApi);

export const getOrder = async (id: string): Promise<Order> => orderFromApi(await api<ApiOrder>(`/orders/${id}`, { noStore: true }));

export const cancelOrder = async (id: string): Promise<Order> =>
  orderFromApi(await api<ApiOrder>(`/orders/${id}/cancel`, { method: 'POST' }));

export interface ReorderResult {
  addedCount: number;
  skipped: { productName: string; reason: string }[];
  notes: { productName: string; note: string }[];
}

export const reorder = (id: string) => api<ReorderResult>(`/orders/${id}/reorder`, { method: 'POST' });

export async function getTracking(orderId: string): Promise<ShipmentTrack[]> {
  return trackingFromApi(await api<ApiTracking>(`/shipments/orders/${orderId}/tracking`, { noStore: true }));
}

/* The invoice is printable HTML behind the customer's token. The tab is opened
   before the request, inside the click — a window.open() after a network round
   trip is no longer attributable to the click and popup blockers kill it. */
export async function openInvoice(id: string, orderNumber: string) {
  const tab = window.open('', '_blank');
  try {
    const url = URL.createObjectURL(await fetchDocument(`/orders/${id}/invoice`));
    if (tab) tab.location.href = url;
    else {
      const a = document.createElement('a');
      a.href = url;
      a.download = `invoice-${orderNumber}.html`;
      document.body.appendChild(a);
      a.click();
      a.remove();
    }
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  } catch (e) {
    tab?.close();
    throw e;
  }
}

// ── Guest order lookup ────────────────────────────────────────────────────

export async function getGuestOrder(orderNumber: string, email: string): Promise<Order> {
  return orderFromApi(await api<ApiOrder>(`/orders/guest/${encodeURIComponent(orderNumber.trim())}`, {
    auth: false, query: { email: email.trim() }, noStore: true,
  }));
}

export async function getGuestTracking(orderNumber: string, email: string): Promise<ShipmentTrack[]> {
  return trackingFromApi(await api<ApiTracking>(`/shipments/guest/${encodeURIComponent(orderNumber.trim())}/tracking`, {
    auth: false, query: { email: email.trim() }, noStore: true,
  }));
}

// ── Shop settings the bag and checkout display ────────────────────────────

export const getPublicSettings = () => api<ApiPublicSettings>('/settings/public', { auth: false });

/** India's zone, for the shipping promise the storefront prints. Display only. */
export async function domesticShipping(): Promise<{ rate: number | null; threshold: number | null } | null> {
  const page = await api<ApiPage<ApiShippingZone> | ApiShippingZone[]>('/shipping-zones', { auth: false, query: { limit: 100 } });
  const zones = Array.isArray(page) ? page : page.items;
  const india = zones.find((z) => (z.countries ?? []).some((c) => c.trim().toLowerCase() === 'india'));
  if (!india) return null;
  const rate = Number(india.rate);
  const t = india.freeShippingThreshold ? Number(india.freeShippingThreshold) : NaN;
  return { rate: Number.isFinite(rate) ? rate : null, threshold: Number.isFinite(t) && t > 0 ? t : null };
}

/** The free-delivery threshold for India, when a zone sets one. Display only. */
export async function domesticFreeShippingThreshold(): Promise<number | null> {
  const page = await api<ApiPage<ApiShippingZone> | ApiShippingZone[]>('/shipping-zones', { auth: false, query: { limit: 100 } });
  const zones = Array.isArray(page) ? page : page.items;
  const india = zones.find((z) => (z.countries ?? []).some((c) => c.trim().toLowerCase() === 'india'));
  const t = india?.freeShippingThreshold ? Number(india.freeShippingThreshold) : NaN;
  return Number.isFinite(t) && t > 0 ? t : null;
}
