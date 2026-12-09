import { api } from '@/lib/axios'
import type { ApiResponse, UserRole } from '@/types/api.types'
import type { SalesPoint } from '@/services/report.service'

/** The signed-in person's own permission keys (an admin gets every key). */
export interface MyAccess {
  role: UserRole
  permissions: string[]
}

export interface DashboardOrder {
  id: string
  orderNumber: string
  status: string
  total: number
  createdAt: string
  customer: string | null
  /** Online order whose payment has not arrived — not a sale yet. */
  awaitingPayment: boolean
}

export interface LowStockItem {
  productId: string
  productName: string
  sku: string
  size: string | null
  colour: string | null
  stock: number
}

/**
 * Each block is present only when the caller holds the permission behind it,
 * so absence means "not yours to see", never "nothing there".
 */
export interface DashboardOverview {
  permissions: string[]
  sales?: {
    today: SalesPoint
    week: { orders: number; revenue: number; previousRevenue: number; change: number | null }
    series: SalesPoint[]
  }
  orders?: {
    toConfirm: number
    awaitingPayment: number
    confirmed: number
    inProduction: number
    readyToDispatch: number
    onHold: number
    recent: DashboardOrder[]
  }
  attention: {
    pendingExchanges?: number
    pendingReviews?: number
    pendingQuestions?: number
    failedNotifications?: number
  }
  catalogue?: {
    published: number
    draft: number
    lowStock: { threshold: number; count: number; items: LowStockItem[] }
  }
}

export const dashboardService = {
  overview: () =>
    api.get<ApiResponse<DashboardOverview>>('/admin/dashboard').then((r) => r.data.data),

  access: () =>
    api.get<ApiResponse<MyAccess>>('/admin/me/access').then((r) => r.data.data),
}
