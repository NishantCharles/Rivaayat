export type Money = number; // paise-free: whole INR

export interface ColorOption {
  name: string;
  hex: string;
  /** second hex renders a two-tone swatch for shot-silk / dual-dye fabrics */
  hex2?: string;
}

export interface ProductVariantAxis {
  label: string;
  values: { value: string; available: boolean }[];
}

export type ProductLabel = 'new' | 'bestseller' | 'made-to-order' | 'sold-out' | 'archive' | 'sale';

/** One purchasable combination, from the API. Inactive variants never reach here. */
export interface Variant {
  id: string;
  size: string | null;
  colour: string | null;
  fabric: string | null;
  sku: string;
  price: Money;
  stock: number;
}

/** A measurement the admin configured for a product (FR-4.1). */
export interface MeasurementParameter {
  id: string;
  name: string;
  unit: 'cm' | 'inch';
  isRequired: boolean;
}

export interface ProductTag {
  id: string;
  name: string;
  type: string;
}

export interface Product {
  id: string;
  slug: string;
  title: string;
  /** short descriptor shown under the title on PDP */
  subtitle: string;
  /** a CategorySlug for the designed catalogue; any category slug the API returns otherwise */
  category: string;
  collection: string;
  price: Money;
  compareAt?: Money;
  /** true when price is a starting point (multiple made-to-measure tiers) */
  priceFrom?: boolean;
  images: string[];
  colors: ColorOption[];
  sizes: ProductVariantAxis;
  labels: ProductLabel[];
  rating: number;
  reviewCount: number;
  fabric: string;
  craft: string;
  origin: string;
  care: string[];
  includes: string[];
  description: string;
  /** unknown for API products — the lead-time copy is hidden rather than guessed */
  leadTimeDays?: number;
  inStock: boolean;

  /* ── API-only fields. Absent on the designed mock catalogue. ── */
  source?: 'mock' | 'api';
  categoryName?: string;
  /** absolute image URLs from the API, gallery order; `images` then holds the placeholder */
  photoUrls?: string[];
  /** photo URL → the variant colour it shows, for photos an admin tagged with one */
  photoColours?: Record<string, string>;
  /** undefined on listing payloads, which carry no variants — fetch the detail when needed */
  variants?: Variant[];
  measurementParameters?: MeasurementParameter[];
  allowsCustomStitching?: boolean;
  allowsStandardSizing?: boolean;
  /** untrusted admin input — only ever rendered through lib/video.ts#embedUrl */
  howToMeasureVideoUrl?: string | null;
  tags?: ProductTag[];
}

export type CategorySlug =
  | 'sherwani' | 'shalwar-kameez' | 'kurta' | 'waistcoat';

export interface Category {
  slug: CategorySlug;
  name: string;
  tagline: string;
  image: string;
  count: number;
}

export interface JournalPost {
  slug: string;
  title: string;
  excerpt: string;
  date: string;
  author: string;
  image: string;
  readMinutes: number;
}

/** Made-to-measure details carried on a bag line. */
export interface CartFit {
  /** set when the numbers were saved to the customer's account */
  profileId?: string;
  profileName?: string;
  /** centimetres, keyed by measurement name — the shape the API snapshots onto an order */
  values: Record<string, number>;
}

export interface CartLine {
  key: string;
  productId: string;
  slug: string;
  title: string;
  image: string;
  price: Money;
  color: string;
  size: string;
  qty: number;
  /** the API variant, when the line was added from one */
  variantId?: string;
  fit?: CartFit;
  /** API mode: why this line can no longer be bought (archived, size hidden, short stock) */
  unavailable?: string;
  /** API mode: added on screen, not yet confirmed by the server */
  pending?: boolean;
}

// ── Checkout and orders (M2) ────────────────────────────────────────────────
/* Order money can carry paise (GST is computed per piece), so these amounts are
   plain rupee numbers that may be fractional — format them with inrExact(). */

export type OrderStatus =
  | 'placed' | 'confirmed' | 'in_production' | 'ready_to_dispatch'
  | 'dispatched' | 'delivered' | 'exchange' | 'cancelled' | 'hold';

/** What a cart would cost right now — POST /orders/quote, the same sum checkout charges. */
export interface PriceQuote {
  subtotal: number;
  /** the code the API applied, or null */
  voucherCode: string | null;
  voucherDiscount: number;
  directDiscount: number;
  directDiscountName: string | null;
  discount: number;
  /** 0 and `shippingKnown: false` until an address is chosen */
  shipping: number;
  shippingKnown: boolean;
  tax: number;
  taxBreakdown: { rate: number; taxable: number; tax: number }[];
  total: number;
}

export interface OrderLine {
  id: string;
  productId: string;
  title: string;
  slug: string | null;
  image: string | null;
  size: string | null;
  colour: string | null;
  qty: number;
  unitPrice: number;
  custom: boolean;
  /** centimetres, as cut */
  measurements: { name: string; value: number; unit: string }[];
}

export interface OrderAddress {
  recipientName: string | null;
  phone: string | null;
  label: string | null;
  line1: string;
  line2: string | null;
  city: string;
  state: string;
  postalCode: string;
  country: string;
}

export interface Order {
  id: string;
  number: string;
  status: OrderStatus;
  statusReason: string | null;
  placedAt: string;
  lines: OrderLine[];
  /** sum of quantities — the list payload may carry no lines */
  pieces: number;
  subtotal: number;
  discount: number;
  shipping: number;
  tax: number;
  total: number;
  currency: string;
  paymentMethod: string | null;
  paymentStatus: string | null;
  address: OrderAddress | null;
  canCancel: boolean;
  /** an online order whose payment has not landed — "Pay now" is offered */
  canPay: boolean;
  guestEmail: string | null;
  /** each discount by name ("Code SAVE10", an offer); empty when unknown */
  discountLines: { label: string; amount: number }[];
  /** M3 exchange-only policy: whether this order can still be exchanged */
  exchange: { open: boolean; closesAt: string | null; reason: string | null };
}

export type ExchangeStatus = 'pending' | 'approved' | 'rejected' | 'completed';

/** A request to exchange one piece of a delivered order. There is no refund path. */
export interface ExchangeRequest {
  id: string;
  orderId: string;
  orderLineId: string;
  title: string;
  size: string | null;
  colour: string | null;
  custom: boolean;
  reason: string;
  status: ExchangeStatus;
  /** the atelier's note on its decision */
  note: string | null;
  requestedAt: string;
  resolvedAt: string | null;
}

export interface ShipmentTrack {
  id: string;
  courier: string | null;
  trackingNumber: string | null;
  /** http(s) only — checked by the API and again by the mapper */
  trackingUrl: string | null;
  status: 'booked' | 'in_transit' | 'delivered' | 'failed';
  dispatchedAt: string | null;
  deliveredAt: string | null;
  checkpoints: { status: string; description: string; location: string; at: string }[];
}

/** An admin hero banner (API mode), ready to draw. */
export interface HeroBanner {
  id: string;
  /** absolute URL on the upload host */
  image: string;
  /** portrait crop served under 768px; null = `image` with `focal` */
  imageMobile: string | null;
  /** object-position keeping the subject in frame */
  focal: string;
  /** the admin's ground colour, painted behind the photo while it loads */
  ground: string | null;
  eyebrow: string;
  title: string;
  /** italic second half of the title; '' when there is none */
  accent: string;
  lede: string;
  /** button text */
  cta: string;
  /** a storefront path or an http(s) URL; null means no button */
  to: string | null;
}
