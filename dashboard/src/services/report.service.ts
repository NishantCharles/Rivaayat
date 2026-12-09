import { api } from '@/lib/axios'
import type { ApiResponse } from '@/types/api.types'

export interface ReportRange {
  from?: string
  to?: string
}

/** A headline figure next to the same-length period before it. */
export interface Metric {
  value: number
  previous: number
  /** null when the previous period was 0 — "up 5 from nothing" is not a percentage. */
  change: number | null
}

export interface ReportSummary {
  range: { from: string; to: string; days: number }
  previousRange: { from: string; to: string }
  revenue: Metric
  orders: Metric
  averageOrderValue: Metric
  unitsSold: number
  discountGiven: number
  shippingCollected: number
  newCustomers: number
  cancelled: { orders: number; value: number }
  /** Online orders whose payment never arrived — reported beside revenue, not in it. Absent on an older API. */
  awaitingPayment?: { orders: number; value: number }
}

export interface SalesPoint {
  /** YYYY-MM-DD, already an Indian calendar day — do not re-parse through UTC. */
  date: string
  orders: number
  revenue: number
}

export interface TopProduct {
  id: string
  name: string
  slug: string
  category: string | null
  units: number
  revenue: number
}

export interface TopCustomer {
  id: string
  name: string
  email: string
  orders: number
  spent: number
}

export interface StatusBreakdown {
  status: string
  orders: number
  value: number
}

export interface OfferRow {
  id: string
  name: string
  kind: 'voucher' | 'direct'
  timesUsed: number
  discountGiven: number
  revenue: number
}

export interface OfferPerformance {
  vouchers: OfferRow[]
  directDiscounts: OfferRow[]
}

const params = (range: ReportRange, extra?: Record<string, unknown>) => ({
  params: { ...(range.from ? { from: range.from } : {}), ...(range.to ? { to: range.to } : {}), ...extra },
})

export const reportService = {
  summary: (range: ReportRange) =>
    api.get<ApiResponse<ReportSummary>>('/admin/reports/summary', params(range)).then((r) => r.data.data),

  salesOverTime: (range: ReportRange) =>
    api.get<ApiResponse<SalesPoint[]>>('/admin/reports/sales-over-time', params(range)).then((r) => r.data.data),

  topProducts: (range: ReportRange, limit = 8) =>
    api.get<ApiResponse<TopProduct[]>>('/admin/reports/top-products', params(range, { limit })).then((r) => r.data.data),

  topCustomers: (range: ReportRange, limit = 8) =>
    api.get<ApiResponse<TopCustomer[]>>('/admin/reports/top-customers', params(range, { limit })).then((r) => r.data.data),

  orderStatus: (range: ReportRange) =>
    api.get<ApiResponse<StatusBreakdown[]>>('/admin/reports/order-status', params(range)).then((r) => r.data.data),

  offers: (range: ReportRange) =>
    api.get<ApiResponse<OfferPerformance>>('/admin/reports/offers', params(range)).then((r) => r.data.data),
}
