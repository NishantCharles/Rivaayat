import type { OrderStatus } from '@/types/api.types'

/**
 * How order statuses read in the panel. The API's values are snake_case
 * identifiers ("ready_to_dispatch"); staff should read words.
 */
export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  placed: 'Placed',
  confirmed: 'Confirmed',
  in_production: 'In production',
  ready_to_dispatch: 'Ready to dispatch',
  dispatched: 'Dispatched',
  delivered: 'Delivered',
  exchange: 'Exchange',
  cancelled: 'Cancelled',
  hold: 'On hold',
}

/** Any status-like value as words: known order statuses by the table, others sentence-cased. */
export function statusLabel(value: string | null | undefined): string {
  if (!value) return ''
  const known = ORDER_STATUS_LABEL[value as OrderStatus]
  if (known) return known
  const words = value.replace(/_/g, ' ').trim()
  return words.charAt(0).toUpperCase() + words.slice(1)
}

/** Payment methods as words ("cod" is a database code). */
export const PAYMENT_METHOD_LABEL: Record<string, string> = {
  cod: 'Cash on delivery',
  card: 'Card',
  wallet: 'Wallet',
  online: 'Online (Razorpay)',
}

export const paymentMethodLabel = (value: string | null | undefined) =>
  value ? PAYMENT_METHOD_LABEL[value] ?? statusLabel(value) : '—'
