// Standard API response wrapper
export interface ApiResponse<T> {
  success: boolean
  statusCode: number
  data: T
}

export interface ApiError {
  success: false
  statusCode: number
  timestamp: string
  path: string
  message: string | string[]
}

// ── Auth ──────────────────────────────────────────────────────
export type UserRole = 'customer' | 'admin' | 'staff'

export interface User {
  id: string
  name: string
  email: string
  phone: string | null
  avatarUrl: string | null
  role: UserRole
  isActive: boolean
  createdAt: string
  updatedAt: string
}

export interface AuthTokens {
  accessToken: string
  refreshToken: string
}

export interface AuthResponse {
  user: User
  accessToken: string
  refreshToken: string
}

// ── Address ───────────────────────────────────────────────────
export interface Address {
  id: string
  userId: string
  label: string
  line1: string
  line2: string | null
  city: string
  state: string
  country: string
  postalCode: string
  isDefault: boolean
  createdAt: string
}

// ── Categories ────────────────────────────────────────────────
export interface Category {
  id: string
  name: string
  slug: string
  description: string | null
  imageUrl: string | null
  parentId: string | null
  sortOrder: number
  isActive: boolean
  children?: Category[]
}

export interface CategoryListResponse {
  items: Category[]
  total: number
  page: number
  limit: number
  totalPages: number
}

// ── Banners ───────────────────────────────────────────────────
export interface Banner {
  id: string
  title: string
  imageUrl: string
  heading: string | null
  headingAccent: string | null
  description: string | null
  linkUrl: string | null
  position: string | null
  bgColor: string | null
  imagePosition: string | null
  isActive: boolean
  sortOrder: number
  createdAt: string
}

// ── Products ──────────────────────────────────────────────────
export interface ProductImage {
  id: string
  url: string
  source: string
  isSelected: boolean
  sortOrder: number
  /** The variant colour this photo shows; null = every colour. Absent from an older API. */
  colour?: string | null
}

export interface ProductVariant {
  id: string
  size: string | null
  colour: string | null
  fabric: string | null
  sku: string
  price: string
  stockQty: number
  /** Off = hidden from the storefront and refused by the cart, but kept for past orders. */
  isActive: boolean
}

/** FR-4.1 — one field of a product's made-to-measure form. */
export interface MeasurementParameter {
  id: string
  name: string
  unit: 'cm' | 'inch'
  isRequired: boolean
  sortOrder: number
}

export interface Product {
  id: string
  name: string
  slug: string
  description: string | null
  basePrice: string
  currency: string
  categoryId: string | null
  category?: { id: string; name: string; slug: string } | null
  allowsCustomStitching: boolean
  /** FR-4.3 — instructional video shown beside the measurement form. */
  howToMeasureVideoUrl?: string | null
  allowsStandardSizing: boolean
  isSale: boolean
  /** FR-5.2 — percent. `null` means "use the price slab"; `0` means exempt. */
  gstRateOverride?: number | string | null
  status: 'draft' | 'published' | 'archived'
  metaTitle: string | null
  metaDescription: string | null
  images: ProductImage[]
  variants: ProductVariant[]
  /** List rows only — `GET /products` sends this count instead of the variants themselves. */
  variantCount?: number
  tags?: { id: string; name: string; type: string }[]
  measurementParameters?: MeasurementParameter[]
  avgRating: number | null
  reviewCount: number
  createdAt: string
}

export interface ProductListResponse {
  items: Product[]
  total: number
  page: number
  limit: number
  totalPages: number
}

// ── Reviews ───────────────────────────────────────────────────
export type ReviewStatus = 'pending' | 'approved' | 'rejected'

export interface Review {
  id: string
  productId: string
  userId: string
  rating: number
  comment: string | null
  photos: string[] | null
  status: ReviewStatus
  user?: { name: string }
  product?: { name: string; images: ProductImage[] }
  createdAt: string
}

// ── Cart ──────────────────────────────────────────────────────
export interface CartItem {
  id: string
  productId: string
  variantId: string | null
  measurementProfileId: string | null
  quantity: number
  priceSnapshot: string
  product: { id: string; name: string; images: ProductImage[]; slug: string }
  variant: ProductVariant | null
}

export interface Cart {
  id: string
  items: CartItem[]
  total: string
}

// ── Orders ────────────────────────────────────────────────────
export type OrderStatus =
  | 'placed' | 'confirmed' | 'in_production'
  | 'ready_to_dispatch' | 'dispatched' | 'delivered'
  | 'exchange' | 'cancelled' | 'hold'

export type PaymentMethod = 'cod' | 'card' | 'wallet' | 'online'
export type PaymentStatus = 'pending' | 'success' | 'failed' | 'refunded'

export interface OrderItem {
  id: string
  productId: string
  variantId: string | null
  quantity: number
  unitPrice: string
  isCustom: boolean
  /** GST snapshotted at checkout (decimal strings) */
  taxRate?: string
  taxAmount?: string
  /** Made-to-measure values, cm, keyed by measurement name */
  measurements?: { id: string; parameterName: string; value: string; unit: 'cm' | 'inch' }[]
  product: { name: string; images: ProductImage[] }
  variant: ProductVariant | null
}

export interface Order {
  id: string
  orderNumber: string
  status: OrderStatus
  subtotal: string
  taxAmount: string
  shippingAmount: string
  discountAmount: string
  /** Each discount by name ("Code SAVE10", an offer's name); absent from an older API. */
  discountLines?: { kind: 'voucher' | 'offer'; label: string; amount: number }[]
  totalAmount: string
  currency: string
  paymentMethod: PaymentMethod | null
  paymentStatus: PaymentStatus | null
  /** Admin detail only: the gateway's references, for reconciling with its dashboard */
  payment?: {
    gateway: string
    transactionId: string | null
    providerOrderId: string | null
    failureReason: string | null
    refundedAmount: string | null
    paidAt: string | null
  } | null
  statusReason: string | null
  items: OrderItem[]
  address?: Address
  addressSnapshot?: {
    id?: string | null
    label?: string | null
    /** Who receives the parcel — typed at checkout (guests, and members since M2) */
    recipientName?: string | null
    phone?: string | null
    line1?: string
    line2?: string | null
    city?: string
    state?: string
    postalCode?: string
    country?: string
  } | null
  createdAt: string
  updatedAt: string
  /** Admin detail only — who to contact about the order */
  customer?: { name: string | null; email: string | null; phone: string | null; isGuest: boolean }
  /** Admin detail only — the statuses the server will accept next */
  nextStatuses?: OrderStatus[]
  /** Admin detail only — every status change, oldest first, with its reason and who made it */
  statusHistory?: { at: string; from: string | null; to: string | null; reason: string | null; by: string | null }[]
}

// ── Wishlist ──────────────────────────────────────────────────
export interface WishlistItem {
  id: string
  productId: string
  product: Product
  createdAt: string
}

// ── Exchanges ─────────────────────────────────────────────────
export type ExchangeStatus = 'pending' | 'approved' | 'rejected' | 'completed'

export interface ExchangeRequest {
  id: string
  orderId: string
  orderItemId: string
  reason: string
  status: ExchangeStatus
  resolvedAt: string | null
  createdAt: string
  order: { orderNumber: string }
  orderItem: OrderItem
}

// ── Measurement Profiles ──────────────────────────────────────
export interface MeasurementProfile {
  id: string
  userId: string
  name: string
  measurementData: Record<string, number>
  createdAt: string
}
