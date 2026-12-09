import type { OrderStatus } from '@/data/types';

/* How an order's status reads to a customer. The API's words are the
   workshop's ("in_production", "ready_to_dispatch"); these are the customer's. */
export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  placed: 'Order placed',
  confirmed: 'Confirmed',
  in_production: 'Being made',
  ready_to_dispatch: 'Ready to ship',
  dispatched: 'On its way',
  delivered: 'Delivered',
  exchange: 'Exchange in progress',
  cancelled: 'Cancelled',
  hold: 'On hold',
};

/** The forward path an order travels; exchange, hold and cancelled sit outside it. */
export const ORDER_STEPS: OrderStatus[] = ['placed', 'confirmed', 'in_production', 'ready_to_dispatch', 'dispatched', 'delivered'];

export const PAYMENT_LABEL: Record<string, string> = {
  cod: 'Cash on delivery',
  card: 'Card',
  wallet: 'Wallet',
  online: 'Online payment',
};

export const PAYMENT_STATUS_LABEL: Record<string, string> = {
  pending: 'To be paid',
  success: 'Paid',
  failed: 'Not paid',
  refunded: 'Refunded',
};

/** Where the last placed order is kept for the confirmation page — this tab only. */
export const LAST_ORDER_KEY = 'rivaayat-last-order';
