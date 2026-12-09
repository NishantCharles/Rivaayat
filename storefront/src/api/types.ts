/* Wire shapes, exactly as the API sends them. Money arrives as a DECIMAL string
   ("28499.00"); src/api/mappers.ts turns these into the storefront's own types
   so no component ever parses a price. */

export interface ApiPage<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface ApiCategory {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  parentId: string | null;
  sortOrder: number;
  isActive: boolean;
}

export interface ApiImage {
  id: string;
  url: string;
  source: 'uploaded' | 'ai_generated';
  isSelected: boolean;
  sortOrder: number;
  /** the variant colour this photo shows; null = every colour (absent from an older API) */
  colour?: string | null;
}

export interface ApiVariant {
  id: string;
  size: string | null;
  colour: string | null;
  fabric: string | null;
  sku: string;
  price: string;
  stockQty: number;
  isActive: boolean;
}

export interface ApiMeasurementParameter {
  id: string;
  name: string;
  unit: 'cm' | 'inch';
  isRequired: boolean;
  sortOrder: number;
}

export interface ApiTag {
  id: string;
  name: string;
  type: string;
}

export interface ApiProduct {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  basePrice: string;
  allowsCustomStitching: boolean;
  allowsStandardSizing: boolean;
  howToMeasureVideoUrl: string | null;
  isSale: boolean;
  status: 'draft' | 'published' | 'archived';
  createdAt: string;
  category: ApiCategory | null;
  tags?: ApiTag[];
  images?: ApiImage[];
  variants?: ApiVariant[];
  measurementParameters?: ApiMeasurementParameter[];
}

/** The lean card payload of /related, /suggest and collection pages. */
export interface ApiCard {
  id: string;
  name: string;
  slug: string;
  basePrice: string;
  isSale?: boolean;
  imageUrl: string | null;
}

export interface ApiSuggest {
  products: ApiCard[];
  categories: { id: string; name: string; slug: string }[];
}

export interface ApiFilterOptions {
  sizes: string[];
  colours: string[];
  /** absent from an API older than the tag filter */
  tags?: { id: string; name: string; type: string }[];
  minPrice: number | null;
  maxPrice: number | null;
}

export interface ApiCollectionSummary {
  id: string;
  slug: string;
  name: string;
  description: string;
  imageUrl: string | null;
  productCount: number | string;
}

export interface ApiCollection {
  id: string;
  slug: string;
  name: string;
  description: string;
  imageUrl: string | null;
  products: ApiCard[];
}

/** One row of a category's size chart. Measurements are inches, DECIMAL strings. */
export interface ApiSizeChartRow {
  id: string;
  categoryId: string | null;
  label: string;
  chest: string | null;
  waist: string | null;
  hip: string | null;
  shoulder: string | null;
  sleeve: string | null;
  length: string | null;
  sortOrder: number;
}

export interface ApiReview {
  id: string;
  productId: string;
  rating: number;
  comment: string | null;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
}

export interface ApiWishlistItem {
  id: string;
  productId: string;
  createdAt: string;
  product: ApiProduct | null;
}

// ── Cart, checkout and orders (M2) ──────────────────────────────────────────

export interface ApiCartItem {
  id: string;
  productId: string;
  variantId: string | null;
  measurementProfileId: string | null;
  /** inline made-to-measure values, cm keyed by measurement name */
  customMeasurements: Record<string, number> | null;
  quantity: number;
  /** today's catalogue price, DECIMAL string */
  priceSnapshot: string;
  available?: boolean;
  unavailableReason?: string | null;
  product: { id: string; name: string; slug: string; images?: ApiImage[] };
  variant: ApiVariant | null;
}

export interface ApiCart {
  id: string | null;
  items: ApiCartItem[];
  total: string;
  /** the guest token this cart answers to, when it is a guest cart */
  cartToken?: string | null;
}

/** POST /cart/items answers with the line, plus the token for a guest. */
export interface ApiAddedItem {
  id: string;
  cartToken?: string | null;
}

export interface ApiQuote {
  subtotal: number;
  /** the voucher applied, as stored (M3); absent from an older API */
  voucherCode?: string | null;
  voucherDiscount: number;
  directDiscount: number;
  directDiscountName: string | null;
  discountAmount: number;
  shippingAmount: number;
  shippingKnown: boolean;
  taxAmount: number;
  taxBreakdown: { rate: number; taxableAmount: number; taxAmount: number }[];
  totalAmount: number;
}

export type ApiOrderStatus =
  | 'placed' | 'confirmed' | 'in_production' | 'ready_to_dispatch'
  | 'dispatched' | 'delivered' | 'exchange' | 'cancelled' | 'hold';

export interface ApiOrderItem {
  id: string;
  productId: string;
  variantId: string | null;
  isCustom: boolean;
  quantity: number;
  unitPrice: string;
  taxRate?: string;
  measurements?: { parameterName: string; value: string; unit: 'cm' | 'inch' }[];
  product?: { name: string; slug: string; images?: ApiImage[] } | null;
  variant?: ApiVariant | null;
}

export interface ApiOrder {
  id: string;
  orderNumber: string;
  status: ApiOrderStatus;
  statusReason: string | null;
  subtotal: string;
  discountAmount: string;
  shippingAmount: string;
  taxAmount: string;
  totalAmount: string;
  currency: string;
  guestEmail?: string | null;
  addressSnapshot: Record<string, string | null> | null;
  createdAt: string;
  items?: ApiOrderItem[];
  paymentMethod?: string | null;
  paymentStatus?: string | null;
  canCancel?: boolean;
  /** an online order still waiting for its payment; absent from an API without online payment */
  canPay?: boolean;
  /** M3 — each discount by name; absent from an older API */
  discountLines?: { kind: 'voucher' | 'offer'; label: string; amount: number }[];
  /** M3 exchange-only policy — whether an exchange can still be requested */
  exchangeWindow?: { open: boolean; closesAt: string | null; reason: string | null };
}

export type ApiExchangeStatus = 'pending' | 'approved' | 'rejected' | 'completed';

export interface ApiExchange {
  id: string;
  orderId: string;
  orderNumber: string;
  orderItemId: string;
  productId: string;
  productName: string;
  size: string | null;
  colour: string | null;
  quantity: number;
  isCustom: boolean;
  reason: string;
  status: ApiExchangeStatus;
  adminNote: string | null;
  requestedAt: string;
  resolvedAt: string | null;
}

export interface ApiTracking {
  shipments: {
    id: string;
    courier: string | null;
    trackingNumber: string | null;
    trackingUrl: string | null;
    status: 'booked' | 'in_transit' | 'delivered' | 'failed';
    bookedAt?: string;
    dispatchedAt: string | null;
    deliveredAt: string | null;
    checkpoints: { status: string; description: string; location: string; occurredAt: string }[];
  }[];
}

export interface ApiPublicSettings {
  exchangeEnabled: boolean;
  /** absent from an API older than M2 */
  currencyRates?: Record<string, number>;
  onlinePaymentEnabled?: boolean;
  /** Cash on delivery: offered at all, and up to what order total (₹, 0 = no limit). Absent from an older API = on, no limit. */
  cod?: { enabled: boolean; maxOrderAmount: number };
  /** M3 — days after delivery an exchange may be requested; 0 = no limit */
  exchangeWindowDays?: number;
  /** M3 — the floating chat button; null = hidden. `number` is digits only. */
  whatsappChat?: { number: string; message: string } | null;
}

export interface ApiShippingZone {
  id: string;
  name: string;
  countries: string[];
  rate: string;
  freeShippingThreshold: string | null;
}

/** POST /create-order — what Razorpay Checkout opens with. Publishable values only. */
export interface ApiRazorpayOrder {
  /** Razorpay's order id (order_…) */
  order_id: string;
  /** paise, fixed by the API from the order row */
  amount: number;
  currency: string;
  key_id: string;
  name?: string;
  description?: string;
  prefill?: { name?: string; email?: string; contact?: string };
  notes?: Record<string, string>;
}

/** POST /verify-payment */
export interface ApiPaymentVerdict {
  status: 'paid' | 'failed' | 'processing';
}

/** GET /order-status/:orderId */
export interface ApiPaymentStatus {
  orderId: string;
  razorpayOrderId: string | null;
  paymentStatus: 'paid' | 'pending' | 'failed' | 'refunded';
  payments: { id: string; status: string; method: string | null; amount: number; currency: string; createdAt: string | null; errorDescription: string | null }[];
}

/** GET /banners?position=hero — active banners only, in the admin's order. */
export interface ApiBanner {
  id: string;
  /** shown as the slide's eyebrow */
  title: string;
  imageUrl: string;
  /** portrait crop for phones; absent on an older API */
  mobileImageUrl?: string | null;
  heading: string | null;
  /** second half of the heading, set in italic */
  headingAccent: string | null;
  description: string | null;
  /** button text; absent on an older API */
  ctaLabel?: string | null;
  /** unvalidated admin text — goes through storefrontLink() before use */
  linkUrl: string | null;
  position: string | null;
  bgColor: string | null;
  /** CSS object-position for the subject */
  imagePosition: string | null;
  isActive: boolean;
  sortOrder: number;
}

/** GET /homepage/sections — the visible sections, in order. Hidden ones are absent. */
export interface ApiHomeSection {
  sectionKey: string;
  sortOrder: number;
}
