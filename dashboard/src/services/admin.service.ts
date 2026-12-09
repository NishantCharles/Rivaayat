import { api } from '@/lib/axios'
import type { ApiResponse, MeasurementParameter, Product, ProductImage, ProductListResponse, Order, OrderStatus, Review } from '@/types/api.types'

export interface PaginatedResponse<T> {
  items: T[]
  total: number
  page: number
  limit: number
  totalPages: number
}

export interface Category {
  id: string
  name: string
  slug: string
  description: string | null
  imageUrl: string | null
  /** null = a top-level category; the storefront's menu shows only those */
  parentId: string | null
  /** lower comes first, on the storefront menu and tiles alike */
  sortOrder: number
  isActive: boolean
  createdAt: string
}

export interface Banner {
  id: string
  title: string
  imageUrl: string
  /** portrait crop for phones; null = imageUrl with its focal point */
  mobileImageUrl?: string | null
  heading: string | null
  headingAccent: string | null
  description: string | null
  /** button text; null = the storefront's default ("Explore") */
  ctaLabel?: string | null
  linkUrl: string | null
  position: string | null
  bgColor: string | null
  imagePosition: string | null
  isActive: boolean
  sortOrder: number
  createdAt: string
}

export interface Voucher {
  id: string
  code: string
  discountType: 'percentage' | 'fixed'
  value: number
  minimumOrderAmount: number | null
  /** Most a percentage voucher takes off, in ₹. null = no cap. */
  maxDiscountAmount: number | string | null
  usageLimit: number | null
  /** Uses per customer (account or guest email). null = unlimited. */
  perUserLimit: number | null
  usedCount: number
  isActive: boolean
  validFrom: string | null
  validTo: string | null
  createdAt: string
}

/** A customer row for the admin table, with their order totals joined in. */
export interface Customer {
  id: string
  name: string
  email: string
  phone: string | null
  role: 'customer' | 'staff' | 'admin'
  isActive: boolean
  createdAt: string
  orderCount: number
  /** Lifetime spend, cancelled orders excluded. */
  totalSpent: number
  lastOrderAt: string | null
}

/** A colour/occasion/fabric/style label attached to products. */
export interface Tag {
  id: string
  name: string
  type: 'colour' | 'occasion' | 'fabric' | 'style' | 'other'
}

/** One row of a size chart — measurements in inches, any of them optional. */
export interface SizeChart {
  id: string
  categoryId: string | null
  label: string
  chest: number | null
  waist: number | null
  hip: number | null
  shoulder: number | null
  sleeve: number | null
  length: number | null
  sortOrder: number
  category?: { id: string; name: string } | null
}

export type ExchangeStatus = 'pending' | 'approved' | 'rejected' | 'completed'

/** One exchange request with the garment it is about (M3 exchange-only policy). */
export interface ExchangeRequest {
  id: string
  orderId: string
  orderNumber: string
  orderItemId: string
  productId: string
  productName: string
  size: string | null
  colour: string | null
  quantity: number
  isCustom: boolean
  reason: string
  status: ExchangeStatus
  /** The atelier's note on its decision — the customer sees it. */
  adminNote: string | null
  requestedAt: string
  resolvedAt: string | null
  replacementShipmentId: string | null
  order?: { id: string; orderNumber: string }
  customer: { name: string | null; email: string | null; phone: string | null }
  /** The moves the server allows from here; the page offers exactly these. */
  nextStatuses: ExchangeStatus[]
}

/** Which image generator the API has (`GET /ai-images/provider`). */
export interface AiImageProviderInfo {
  provider: string
  /** false = the local studio preview generator, not an AI service */
  isAi: boolean
}

export const AI_IMAGE_STYLES = ['studio', 'lifestyle', 'heritage', 'editorial', 'detail'] as const
export type AiImageStyle = (typeof AI_IMAGE_STYLES)[number]

/** FR-8.5 — what a bulk status change actually did. */
export interface BulkStatusResult {
  updatedCount: number
  updated: { id: string; orderNumber: string; from: string }[]
  unchanged: { id: string; orderNumber: string }[]
  failed: { id: string; reason: string }[]
}

export interface Notification {
  id: string
  userId: string | null
  orderId: string | null
  channel: 'email' | 'whatsapp'
  type: 'order_confirmed' | 'dispatched' | 'delivered' | 'abandoned_cart' | 'exchange_update' | 'order_cancelled' | 'order_status_update'
  status: 'queued' | 'sent' | 'failed'
  /** The address actually used, snapshotted when queued. Prefer this over `user.email`. */
  recipient: string | null
  attempts: number
  lastError: string | null
  sentAt: string | null
  createdAt: string
  user?: { name: string; email: string } | null
  /** The order it was about, so the row can link to it */
  orderNumber?: string | null
}

export interface Shipment {
  id: string
  orderId: string
  provider?: string
  courier: string | null
  trackingNumber: string | null
  trackingUrl?: string | null
  labelUrl: string | null
  status: 'booked' | 'in_transit' | 'delivered' | 'failed'
  dispatchedAt: string | null
  deliveredAt: string | null
  createdAt: string
  order?: { id: string; orderNumber: string; status: string }
}

export type ShipmentStatus = Shipment['status']

/** One shipment with its checkpoint timeline (`GET /shipments/admin/orders/:id/tracking`). */
export interface ShipmentTimeline {
  id: string
  courier: string | null
  provider: string
  trackingNumber: string | null
  trackingUrl: string | null
  labelUrl?: string | null
  status: ShipmentStatus
  bookedAt: string
  dispatchedAt: string | null
  deliveredAt: string | null
  checkpoints: { status: string; description: string; location: string; occurredAt: string }[]
}

/** How the courier is set up — decides whether "Book with courier" is offered. */
export interface CourierInfo {
  provider: string
  canBook: boolean
  ratesEnabled: boolean
  originPincode: string
  /** Why the configured provider cannot be used, when it cannot */
  problem: string | null
}

export interface CourierRate {
  serviceCode: string
  serviceName: string
  cost: number
  estimatedDays: number | null
}

export interface ShipmentInput {
  courier?: string
  trackingNumber?: string
  trackingUrl?: string
  labelUrl?: string
}

export interface DirectDiscount {
  id: string
  name: string
  discountType: 'percentage' | 'fixed'
  /** decimal(12,2) — the API returns it as a string */
  value: string
  conditions: Record<string, unknown> | null
  /** null = live from the start */
  validFrom: string | null
  /** null = never expires */
  validTo: string | null
  /** null = unlimited */
  usageLimit: number | null
  usedCount: number
  isActive: boolean
  createdAt: string
}

export interface StaffRole {
  id: string
  name: string
  /** Full rows, not keys — the API returns the related permissions. */
  permissions: Permission[]
}

/**
 * A row of the `permissions` table. `isSystem` marks the keys the backend code
 * enforces with @RequirePermission — those cannot be deleted or renamed. Ones
 * an admin adds are isSystem: false and grant nothing until a developer wires
 * the key to an endpoint.
 */
export interface Permission {
  id: string
  key: string
  label: string
  groupName: string
  isSystem: boolean
  createdAt?: string
}

export interface StaffAccount {
  id: string
  userId: string
  roleId: string
  user: { name: string; email: string }
  role: StaffRole
  createdAt: string
}

export interface AuditLog {
  id: string
  actorId: string | null
  actorName: string | null
  actorEmail: string | null
  action: string
  entityType: string
  entityId: string
  metadata: Record<string, unknown> | null
  createdAt: string
}

export interface ShippingZone {
  id: string
  name: string
  countries: string[]
  rate: number
  freeShippingThreshold: number | null
  createdAt: string
}

export const adminService = {
  products: {
    getAll: (params?: Record<string, string | number>) =>
      api.get<ApiResponse<ProductListResponse>>('/products', { params }).then(r => r.data.data),
    getOne: (id: string) =>
      api.get<ApiResponse<Product>>(`/products/${id}`).then(r => r.data.data),
    create: (data: Record<string, unknown>) =>
      api.post<ApiResponse<Product>>('/products', data).then(r => r.data.data),
    update: (id: string, data: Record<string, unknown>) =>
      api.patch<ApiResponse<Product>>(`/products/${id}`, data).then(r => r.data.data),
    remove: (id: string) => api.delete(`/products/${id}`),
    addVariant: (id: string, data: Record<string, unknown>) =>
      api.post(`/products/${id}/variants`, data).then(r => r.data),
    updateVariant: (id: string, variantId: string, data: Record<string, unknown>) =>
      api.patch(`/products/${id}/variants/${variantId}`, data).then(r => r.data),
    removeVariant: (id: string, variantId: string) =>
      api.delete(`/products/${id}/variants/${variantId}`),
    addImage: (id: string, data: { url: string; source?: string }) =>
      api.post(`/products/${id}/images`, data).then(r => r.data),
    /**
     * ⚠️ Admin must read images from here, not from `product.images`.
     * `GET /products/:id` is public and returns **selected images only** — an
     * admin loading the product would never see the ones they need to select.
     */
    allImages: (id: string) =>
      api.get<ApiResponse<ProductImage[]>>(`/products/${id}/images/all`).then(r => r.data.data),
    updateImage: (id: string, imageId: string, data: { isSelected?: boolean; sortOrder?: number; colour?: string | null }) =>
      api.patch<ApiResponse<ProductImage>>(`/products/${id}/images/${imageId}`, data).then(r => r.data.data),
    removeImage: (id: string, imageId: string) =>
      api.delete(`/products/${id}/images/${imageId}`),
    /** FR-11 — which generator is configured; shown before staff generate. */
    aiProvider: () =>
      api.get<ApiResponse<AiImageProviderInfo>>('/ai-images/provider').then(r => r.data.data),
    /**
     * FR-11.2 — one unpublished image per style, from the base photo.
     *
     * ⚠️ Own timeout: a real AI service takes tens of seconds per image, and the
     * shared 5 s axios timeout would abort a generation the server finishes.
     */
    generateAiImages: (id: string, data: { baseImageId: string; styles: AiImageStyle[]; prompt?: string }) =>
      api.post<ApiResponse<{ images: ProductImage[]; failures: string[] }>>(`/products/${id}/ai-images`, data, { timeout: 240_000 })
        .then(r => r.data.data),
    /** FR-11.3 — show the chosen AI images on the storefront. */
    publishAiImages: (id: string, imageIds: string[]) =>
      api.post<ApiResponse<ProductImage[]>>(`/products/${id}/ai-images/publish`, { imageIds }).then(r => r.data.data),
    /** FR-4.1 — the fields of this product's made-to-measure form. */
    addMeasurement: (id: string, data: Omit<MeasurementParameter, 'id'>) =>
      api.post<ApiResponse<MeasurementParameter>>(`/products/${id}/measurement-parameters`, data).then(r => r.data.data),
    updateMeasurement: (id: string, paramId: string, data: Partial<Omit<MeasurementParameter, 'id'>>) =>
      api.patch<ApiResponse<MeasurementParameter>>(`/products/${id}/measurement-parameters/${paramId}`, data).then(r => r.data.data),
    removeMeasurement: (id: string, paramId: string) =>
      api.delete(`/products/${id}/measurement-parameters/${paramId}`),
  },

  categories: {
    getAll: (page = 1, limit = 10) =>
      api.get<ApiResponse<PaginatedResponse<Category>>>('/categories/admin/all', { params: { page, limit } }).then(r => r.data.data),
    /**
     * Every category, for pickers. The API caps a page at 100, so a single
     * `getAll(1, 100)` silently left category 101 onwards unpickable; this
     * walks the pages. Same shape as one page, so callers read `.items`.
     */
    listAll: async (): Promise<PaginatedResponse<Category>> => {
      const first = await adminService.categories.getAll(1, 100)
      const items = [...first.items]
      for (let page = 2; page <= Math.min(first.totalPages, 50); page++) {
        items.push(...(await adminService.categories.getAll(page, 100)).items)
      }
      return { items, total: first.total, page: 1, limit: items.length, totalPages: 1 }
    },
    create: (data: { name: string; description?: string; imageUrl?: string; parentId?: string; sortOrder?: number; isActive?: boolean }) =>
      api.post<ApiResponse<Category>>('/categories', data).then(r => r.data.data),
    update: (id: string, data: Partial<{ name: string; description: string; imageUrl: string; parentId: string | null; sortOrder: number; isActive: boolean }>) =>
      api.patch<ApiResponse<Category>>(`/categories/${id}`, data).then(r => r.data.data),
    remove: (id: string) => api.delete(`/categories/${id}`),
  },

  orders: {
    /**
     * FR-8.5 — move several orders at once.
     *
     * ⚠️ Returns a per-order breakdown, not a bare success. Some ids may not
     * exist and some orders may already be in the target status; the caller has
     * to show that, or an admin believes they dispatched forty parcels when
     * they dispatched thirty-eight.
     */
    bulkStatus: (orderIds: string[], status: OrderStatus, statusReason?: string) =>
      api.patch<ApiResponse<BulkStatusResult>>('/orders/admin/bulk-status', {
        orderIds, status, ...(statusReason ? { statusReason } : {}),
      }).then(r => r.data.data),

    // Paginated and filtered on the server. It used to return every order and
    // the page filtered/sliced in the browser, and the dashboard fetched the lot
    // just to count it.
    getAll: (params?: { page?: number; limit?: number; status?: string; search?: string }) =>
      api.get<ApiResponse<PaginatedResponse<Order>>>('/orders/admin/all', { params }).then(r => r.data.data),
    getOne: (id: string) =>
      api.get<ApiResponse<Order>>(`/orders/admin/${id}`).then(r => r.data.data),
    updateStatus: (id: string, status: OrderStatus, statusReason?: string) =>
      api.patch<ApiResponse<Order>>(`/orders/${id}/status`, { status, statusReason }).then(r => r.data.data),
    confirmCOD: (orderId: string) =>
      api.patch(`/payments/orders/${orderId}/confirm-cod`).then(r => r.data),
    // An online refund waits on the payment gateway, well past the 5s default.
    refund: (orderId: string) =>
      api.patch(`/payments/orders/${orderId}/refund`, undefined, { timeout: 30000 }).then(r => r.data),
  },

  reviews: {
    /** The moderation queue, a page at a time (oldest first). */
    getPending: (page = 1, limit = 12) =>
      api.get<ApiResponse<PaginatedResponse<Review>>>('/reviews/pending', { params: { page, limit } }).then(r => r.data.data),
    updateStatus: (id: string, status: 'approved' | 'rejected') =>
      api.patch<ApiResponse<Review>>(`/reviews/${id}/status`, { status }).then(r => r.data.data),
  },

  banners: {
    // Backend is the single source of truth — no localStorage copy, so an edit
    // here is visible to every visitor and on every device.
    getAll: (page = 1, limit = 10): Promise<PaginatedResponse<Banner>> =>
      api
        .get<ApiResponse<PaginatedResponse<Banner>>>('/banners/admin/all', { params: { page, limit } })
        .then(r => r.data.data),
    create: (data: Record<string, unknown>): Promise<Banner> =>
      api.post<ApiResponse<Banner>>('/banners', data).then(r => r.data.data),
    update: (id: string, data: Record<string, unknown>): Promise<Banner> =>
      api.patch<ApiResponse<Banner>>(`/banners/${id}`, data).then(r => r.data.data),
    remove: (id: string): Promise<void> =>
      api.delete(`/banners/${id}`).then(() => undefined),
  },

  vouchers: {
    getAll: (page = 1, limit = 10) =>
      api.get<ApiResponse<PaginatedResponse<Voucher>>>('/admin/vouchers', { params: { page, limit } }).then(r => r.data.data),
    getOne: (id: string) =>
      api.get<ApiResponse<Voucher>>(`/admin/vouchers/${id}`).then(r => r.data.data),
    create: (data: Record<string, unknown>) =>
      api.post<ApiResponse<Voucher>>('/admin/vouchers', data).then(r => r.data.data),
    update: (id: string, data: Record<string, unknown>) =>
      api.patch<ApiResponse<Voucher>>(`/admin/vouchers/${id}`, data).then(r => r.data.data),
    remove: (id: string) => api.delete(`/admin/vouchers/${id}`),
  },

  // Tags and size charts return full arrays: the product form needs every tag
  // to build its picker, so these pages page in the browser instead.
  tags: {
    getAll: () => api.get<ApiResponse<Tag[]>>('/tags').then(r => r.data.data),
    create: (data: { name: string; type?: string }) =>
      api.post<ApiResponse<Tag>>('/tags', data).then(r => r.data.data),
    update: (id: string, data: { name?: string; type?: string }) =>
      api.patch<ApiResponse<Tag>>(`/tags/${id}`, data).then(r => r.data.data),
    remove: (id: string) => api.delete(`/tags/${id}`),
  },

  sizeCharts: {
    getAll: () => api.get<ApiResponse<SizeChart[]>>('/size-charts').then(r => r.data.data),
    create: (data: Record<string, unknown>) =>
      api.post<ApiResponse<SizeChart>>('/size-charts', data).then(r => r.data.data),
    update: (id: string, data: Record<string, unknown>) =>
      api.patch<ApiResponse<SizeChart>>(`/size-charts/${id}`, data).then(r => r.data.data),
    remove: (id: string) => api.delete(`/size-charts/${id}`),
  },

  exchanges: {
    getAll: (params?: { page?: number; limit?: number; status?: string }) =>
      api.get<ApiResponse<PaginatedResponse<ExchangeRequest>>>('/exchanges/admin/all', { params }).then(r => r.data.data),
    setStatus: (id: string, status: ExchangeStatus, adminNote?: string | null) =>
      api.patch<ApiResponse<ExchangeRequest>>(`/exchanges/${id}/status`, {
        status, ...(adminNote !== undefined ? { adminNote } : {}),
      }).then(r => r.data.data),
  },

  notifications: {
    getAll: (params?: { page?: number; limit?: number; status?: string; channel?: string }) =>
      api.get<ApiResponse<PaginatedResponse<Notification>>>('/notifications/admin/all', { params }).then(r => r.data.data),
    markSent: (id: string) => api.patch<ApiResponse<Notification>>(`/notifications/${id}/sent`).then(r => r.data.data),
    markFailed: (id: string) => api.patch<ApiResponse<Notification>>(`/notifications/${id}/failed`).then(r => r.data.data),
    /** Back on the queue; the dispatcher sends it on its next run. */
    retry: (id: string) => api.patch<ApiResponse<Notification>>(`/notifications/${id}/retry`).then(r => r.data.data),
  },

  shipments: {
    getAll: (params?: { page?: number; limit?: number; status?: string; search?: string }) =>
      api.get<ApiResponse<PaginatedResponse<Shipment>>>('/shipments/admin/all', { params }).then(r => r.data.data),
    create: (data: { orderId: string } & ShipmentInput) =>
      api.post<ApiResponse<Shipment>>('/shipments', data).then(r => r.data.data),
    /** A status change or a note records a checkpoint the customer sees. */
    update: (id: string, data: { status?: string; note?: string; location?: string } & ShipmentInput) =>
      api.patch<ApiResponse<Shipment>>(`/shipments/${id}`, data).then(r => r.data.data),
    /** Every shipment of one order, each with its checkpoints */
    forOrder: (orderId: string) =>
      api.get<ApiResponse<{ shipments: ShipmentTimeline[] }>>(`/shipments/admin/orders/${orderId}/tracking`).then(r => r.data.data.shipments),
    courier: () =>
      api.get<ApiResponse<CourierInfo>>('/shipments/admin/courier').then(r => r.data.data),
    /** FR-9.2 — the manual courier refuses; the server says why */
    book: (orderId: string) =>
      api.post<ApiResponse<Shipment>>(`/shipments/admin/orders/${orderId}/book`).then(r => r.data.data),
    /** FR-9.1 — empty means the courier quotes nothing; shipping zones apply */
    rates: (params: { postalCode: string; country?: string; weightKg?: number }) =>
      api.get<ApiResponse<CourierRate[]>>('/shipments/admin/rates', { params }).then(r => r.data.data),
  },

  customers: {
    getAll: (params?: { page?: number; limit?: number; search?: string; role?: string }) =>
      api.get<ApiResponse<PaginatedResponse<Customer>>>('/users/admin/list', { params }).then(r => r.data.data),
  },

  directDiscounts: {
    getAll: (page = 1, limit = 10) =>
      api.get<ApiResponse<PaginatedResponse<DirectDiscount>>>('/admin/direct-discounts', { params: { page, limit } }).then(r => r.data.data),
    getOne: (id: string) =>
      api.get<ApiResponse<DirectDiscount>>(`/admin/direct-discounts/${id}`).then(r => r.data.data),
    create: (data: Record<string, unknown>) =>
      api.post<ApiResponse<DirectDiscount>>('/admin/direct-discounts', data).then(r => r.data.data),
    update: (id: string, data: Record<string, unknown>) =>
      api.patch<ApiResponse<DirectDiscount>>(`/admin/direct-discounts/${id}`, data).then(r => r.data.data),
    remove: (id: string) => api.delete(`/admin/direct-discounts/${id}`),
  },

  staff: {
    getAccounts: (page = 1, limit = 10) =>
      api.get<ApiResponse<PaginatedResponse<StaffAccount>>>('/admin/staff/accounts', { params: { page, limit } }).then(r => r.data.data),
    assign: (data: { userId: string; roleId: string }) =>
      api.post<ApiResponse<StaffAccount>>('/admin/staff/accounts', data).then(r => r.data.data),
    // A new person: creates their sign-in account and gives it the role at once.
    createMember: (data: { name: string; email: string; password: string; phone?: string; roleId: string }) =>
      api.post<ApiResponse<StaffAccount>>('/admin/staff/members', data).then(r => r.data.data),
    revoke: (userId: string) => api.delete(`/admin/staff/accounts/${userId}`),
    getRoles: () => api.get<ApiResponse<StaffRole[]>>('/admin/staff/roles').then(r => r.data.data),
    // The catalogue is a database table now, so the checkboxes always reflect
    // whatever permissions currently exist — including ones an admin added.
    getPermissions: () =>
      api.get<ApiResponse<Permission[]>>('/admin/staff/permissions').then(r => r.data.data),
    createPermission: (data: { key: string; label: string; groupName?: string }) =>
      api.post<ApiResponse<Permission>>('/admin/staff/permissions', data).then(r => r.data.data),
    updatePermission: (id: string, data: { key?: string; label?: string; groupName?: string }) =>
      api.patch<ApiResponse<Permission>>(`/admin/staff/permissions/${id}`, data).then(r => r.data.data),
    deletePermission: (id: string) => api.delete(`/admin/staff/permissions/${id}`),
    createRole: (data: { name: string; permissions: string[] }) =>
      api.post<ApiResponse<StaffRole>>('/admin/staff/roles', data).then(r => r.data.data),
    updateRole: (id: string, data: { name?: string; permissions?: string[] }) =>
      api.patch<ApiResponse<StaffRole>>(`/admin/staff/roles/${id}`, data).then(r => r.data.data),
    deleteRole: (id: string) => api.delete(`/admin/staff/roles/${id}`),
  },

  auditLogs: {
    getAll: (page = 1, limit = 50, entityType?: string) =>
      api.get<ApiResponse<PaginatedResponse<AuditLog>>>('/admin/audit-logs', { params: { page, limit, ...(entityType ? { entityType } : {}) } }).then(r => r.data.data),
  },

  shippingZones: {
    getAll: (page = 1, limit = 10) =>
      api.get<ApiResponse<PaginatedResponse<ShippingZone>>>('/shipping-zones', { params: { page, limit } }).then(r => r.data.data),
    create: (data: Record<string, unknown>) =>
      api.post<ApiResponse<ShippingZone>>('/shipping-zones', data).then(r => r.data.data),
    update: (id: string, data: Record<string, unknown>) =>
      api.patch<ApiResponse<ShippingZone>>(`/shipping-zones/${id}`, data).then(r => r.data.data),
    remove: (id: string) => api.delete(`/shipping-zones/${id}`),
  },

  users: {
    search: (q: string) =>
      api.get<ApiResponse<{ id: string; name: string; email: string; role: string }[]>>('/users/admin/search', { params: { q } }).then(r => r.data.data),
  },

  upload: {
    image: async (file: File): Promise<string> => {
      const send = async () => {
        const formData = new FormData()
        formData.append('file', file)
        const res = await api.post<{ success: boolean; data: { url: string } }>(
          '/uploads',
          formData,
          // A camera photo (up to 15 MB) on an ordinary connection takes longer
          // than the shared 5 s timeout, which aborted uploads the server finished.
          { headers: { 'Content-Type': 'multipart/form-data' }, timeout: 120_000 }
        )
        return res.data.data.url
      }
      try {
        return await send()
      } catch (err) {
        // A dropped connection, a 429 or a 5xx (the API host recycling or
        // cold-starting) is usually gone a moment later, which is why uploads
        // failed only "sometimes": retry those once. A 4xx is the file itself
        // (too large, not an image) and would only fail again, and a 2-minute
        // timeout retried would keep the admin waiting another two.
        const e = err as { code?: string; response?: { status?: number } }
        const status = e?.response?.status
        if (e?.code === 'ECONNABORTED' || (status !== undefined && status !== 429 && status < 500)) throw err
        await new Promise(r => setTimeout(r, 1500))
        return send()
      }
    },
  },
}
