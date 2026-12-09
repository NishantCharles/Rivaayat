import type { ApiBanner, ApiCard, ApiCartItem, ApiExchange, ApiImage, ApiOrder, ApiProduct, ApiQuote, ApiTracking } from './types';
import type { CartLine, ExchangeRequest, ExchangeStatus, HeroBanner, Order, OrderStatus, PriceQuote, Product, ProductLabel, ShipmentTrack, Variant } from '@/data/types';
import { colourHex } from '@/lib/colours';

/* API shapes → the storefront's Product, so every component keeps rendering
   one type whichever catalogue is behind it. Fields the API has no notion of
   (craft, origin, care, lead time) come through empty and the UI hides them
   rather than inventing copy for a real product. */

const money = (v: string | number | null | undefined) => Math.round(Number(v ?? 0) || 0);

/* Art shown when a product has no photograph, or its photograph fails to load.
   The upload host is a separate server, so a broken image is a real case. */
const PLACEHOLDER: Record<string, string> = {
  sherwani: '/img/cat-sherwani.svg',
  'shalwar-kameez': '/img/cat-shalwar-kameez.svg',
  kurta: '/img/cat-kurta.svg',
  waistcoat: '/img/cat-waistcoat.svg',
  'custom-orders': '/img/cat-custom.svg',
};
export const placeholderFor = (category: string) => PLACEHOLDER[category] ?? '/img/cat-new.svg';

/* Garment sizes have an order that is not alphabetical. Numeric sizes (chest
   inches) sort numerically; anything else keeps the order it arrived in. */
const SIZE_ORDER = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL', '3XL', '4XL'];
export function sortSizes(sizes: string[]) {
  const rank = (s: string) => {
    const i = SIZE_ORDER.indexOf(s.toUpperCase());
    if (i >= 0) return i;
    const n = parseFloat(s);
    return Number.isNaN(n) ? 1000 : 100 + n;
  };
  return [...sizes].sort((a, b) => rank(a) - rank(b));
}

const unique = <T,>(xs: (T | null | undefined)[]) => [...new Set(xs.filter((x): x is T => x != null && x !== ''))];

function base(p: { id: string; name: string; slug: string; basePrice: string; isSale?: boolean }, category: string): Product {
  return {
    id: p.id,
    slug: p.slug,
    title: p.name,
    subtitle: '',
    category,
    collection: '',
    price: money(p.basePrice),
    images: [placeholderFor(category)],
    colors: [],
    sizes: { label: 'Size', values: [] },
    labels: p.isSale ? ['sale'] : [],
    rating: 0,
    reviewCount: 0,
    fabric: '',
    craft: '',
    origin: '',
    care: [],
    includes: [],
    description: '',
    inStock: true,
    source: 'api',
    photoUrls: [],
  };
}

export function productFromApi(p: ApiProduct): Product {
  const category = p.category?.slug ?? '';
  const out = base(p, category);

  out.categoryName = p.category?.name ?? '';
  out.collection = out.categoryName;
  out.description = p.description ?? '';
  out.allowsCustomStitching = p.allowsCustomStitching;
  out.allowsStandardSizing = p.allowsStandardSizing;
  out.howToMeasureVideoUrl = p.howToMeasureVideoUrl;
  out.tags = p.tags ?? [];
  /* FR-11.4 — unselected images are an admin's rejects. Public reads already
     strip them; filtering again costs nothing and covers the account reads
     (wishlist) that return a product with every image attached. */
  const shown = [...(p.images ?? [])]
    .filter((i) => i.isSelected !== false)
    .sort((a, b) => a.sortOrder - b.sortOrder);
  out.photoUrls = shown.map((i) => i.url);
  /* Photos tagged with a variant colour, so the product page can show the
     colour the customer picked (shotsFor). Untagged photos show for every colour. */
  const tagged = shown.filter((i) => i.colour?.trim());
  if (tagged.length) out.photoColours = Object.fromEntries(tagged.map((i) => [i.url, i.colour!.trim()]));

  if (p.measurementParameters) {
    out.measurementParameters = [...p.measurementParameters]
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map(({ id, name, unit, isRequired }) => ({ id, name: name.trim(), unit, isRequired }));
  }

  /* Listing payloads carry no variants; leaving `variants` undefined (not [])
     is how QuickView knows to fetch the detail before offering sizes. */
  if (p.variants) {
    const variants: Variant[] = p.variants
      .filter((v) => v.isActive)
      .map((v) => ({
        id: v.id,
        size: v.size?.trim() || null,
        colour: v.colour?.trim() || null,
        fabric: v.fabric?.trim() || null,
        sku: v.sku,
        price: money(v.price),
        stock: v.stockQty,
      }));
    out.variants = variants;

    const colours = unique(variants.map((v) => v.colour));
    const sizes = sortSizes(unique(variants.map((v) => v.size)));
    const fabrics = unique(variants.map((v) => v.fabric));

    out.colors = colours.map((name) => ({ name, hex: colourHex(name) }));
    out.sizes = {
      label: 'Size',
      values: sizes.map((value) => ({ value, available: variants.some((v) => v.size === value && v.stock > 0) })),
    };
    out.fabric = fabrics.join(', ');
    if (fabrics.length && out.categoryName) out.subtitle = `${fabrics.join(' · ')} ${out.categoryName.toLowerCase()}`;

    /* Sold out only when nothing can be ordered at all. A piece whose sized
       stock is gone can still be made to measure. */
    const noStock = variants.length > 0 && variants.every((v) => v.stock <= 0);
    out.inStock = !(noStock && !p.allowsCustomStitching);
  }

  const labels: ProductLabel[] = [];
  if (p.isSale) labels.push('sale');
  if (!p.allowsStandardSizing && p.allowsCustomStitching) labels.push('made-to-order');
  if (!out.inStock) labels.push('sold-out');
  out.labels = labels;

  return out;
}

/** The lean card payloads (related, collections, suggest). Enough for a ProductCard. */
export function productFromCard(c: ApiCard, category = ''): Product {
  const out = base(c, category);
  out.photoUrls = c.imageUrl ? [c.imageUrl] : [];
  return out;
}

// ── Cart, checkout and orders (M2) ──────────────────────────────────────────

/** Rupees to the paisa — order totals carry GST, so these are not rounded. */
const rupees = (v: string | number | null | undefined) => {
  const n = Number(v ?? 0);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
};

/** First selected photograph, gallery order. */
const firstImage = (images: ApiImage[] | undefined) =>
  [...(images ?? [])].filter((i) => i.isSelected !== false).sort((a, b) => a.sortOrder - b.sortOrder)[0]?.url ?? null;

/** Only http(s) — a tracking link is rendered as <a href>. */
const httpUrl = (u: string | null | undefined) => (u && /^https?:\/\//i.test(u) ? u : null);

/* A server cart line → the bag line the drawer already renders. `prev` is the
   same line as it was on screen: the server has no notion of the colour picked
   for a made-to-measure piece or the name of the saved profile, so those carry
   over from what the customer chose rather than vanish on the next refresh. */
export function cartLineFromApi(item: ApiCartItem, prev?: CartLine): CartLine {
  const custom = !!item.measurementProfileId || !!item.customMeasurements;
  return {
    key: item.id,
    productId: item.productId,
    slug: item.product.slug,
    title: item.product.name,
    image: firstImage(item.product.images) ?? prev?.image ?? placeholderFor(''),
    price: money(item.priceSnapshot),
    color: item.variant?.colour ?? prev?.color ?? '',
    size: item.variant?.size ?? (custom ? 'Made to measure' : prev?.size ?? ''),
    qty: item.quantity,
    variantId: item.variantId ?? undefined,
    fit: custom
      ? {
        profileId: item.measurementProfileId ?? undefined,
        profileName: item.measurementProfileId ? (prev?.fit?.profileName ?? 'Saved measurements') : undefined,
        values: item.customMeasurements ?? prev?.fit?.values ?? {},
      }
      : undefined,
    unavailable: item.available === false ? (item.unavailableReason || 'No longer available') : undefined,
  };
}

export function quoteFromApi(q: ApiQuote): PriceQuote {
  return {
    subtotal: rupees(q.subtotal),
    voucherCode: q.voucherCode ?? null,
    voucherDiscount: rupees(q.voucherDiscount),
    directDiscount: rupees(q.directDiscount),
    directDiscountName: q.directDiscountName,
    discount: rupees(q.discountAmount),
    shipping: rupees(q.shippingAmount),
    shippingKnown: q.shippingKnown,
    tax: rupees(q.taxAmount),
    taxBreakdown: (q.taxBreakdown ?? []).map((t) => ({ rate: Number(t.rate), taxable: rupees(t.taxableAmount), tax: rupees(t.taxAmount) })),
    total: rupees(q.totalAmount),
  };
}

const ORDER_STATUSES: OrderStatus[] = ['placed', 'confirmed', 'in_production', 'ready_to_dispatch', 'dispatched', 'delivered', 'exchange', 'cancelled', 'hold'];

export function orderFromApi(o: ApiOrder): Order {
  const a = o.addressSnapshot;
  const lines = (o.items ?? []).map((i) => ({
    id: i.id,
    productId: i.productId,
    title: i.product?.name ?? 'A piece no longer listed',
    slug: i.product?.slug ?? null,
    image: firstImage(i.product?.images),
    size: i.variant?.size ?? null,
    colour: i.variant?.colour ?? null,
    qty: i.quantity,
    unitPrice: rupees(i.unitPrice),
    custom: i.isCustom,
    measurements: (i.measurements ?? []).map((m) => ({ name: m.parameterName, value: Number(m.value), unit: m.unit })),
  }));
  return {
    id: o.id,
    number: o.orderNumber,
    status: ORDER_STATUSES.includes(o.status) ? o.status : 'placed',
    statusReason: o.statusReason,
    placedAt: o.createdAt,
    lines,
    pieces: lines.reduce((n, l) => n + l.qty, 0),
    subtotal: rupees(o.subtotal),
    discount: rupees(o.discountAmount),
    shipping: rupees(o.shippingAmount),
    tax: rupees(o.taxAmount),
    total: rupees(o.totalAmount),
    currency: o.currency || 'INR',
    paymentMethod: o.paymentMethod ?? null,
    paymentStatus: o.paymentStatus ?? null,
    address: a && a.line1
      ? {
        recipientName: a.recipientName ?? null,
        phone: a.phone ?? null,
        label: a.label ?? null,
        line1: a.line1,
        line2: a.line2 ?? null,
        city: a.city ?? '',
        state: a.state ?? '',
        postalCode: a.postalCode ?? '',
        country: a.country ?? '',
      }
      : null,
    canCancel: !!o.canCancel,
    canPay: !!o.canPay,
    guestEmail: o.guestEmail ?? null,
    discountLines: (o.discountLines ?? []).map((d) => ({ label: d.label, amount: rupees(d.amount) })),
    exchange: {
      open: !!o.exchangeWindow?.open,
      closesAt: o.exchangeWindow?.closesAt ?? null,
      reason: o.exchangeWindow?.reason ?? null,
    },
  };
}

const EXCHANGE_STATUSES: ExchangeStatus[] = ['pending', 'approved', 'rejected', 'completed'];

export function exchangeFromApi(x: ApiExchange): ExchangeRequest {
  return {
    id: x.id,
    orderId: x.orderId,
    orderLineId: x.orderItemId,
    title: x.productName,
    size: x.size,
    colour: x.colour,
    custom: !!x.isCustom,
    reason: x.reason,
    status: EXCHANGE_STATUSES.includes(x.status) ? x.status : 'pending',
    note: x.adminNote,
    requestedAt: x.requestedAt,
    resolvedAt: x.resolvedAt,
  };
}

export function trackingFromApi(t: ApiTracking): ShipmentTrack[] {
  return (t.shipments ?? []).map((s) => ({
    id: s.id,
    courier: s.courier,
    trackingNumber: s.trackingNumber,
    trackingUrl: httpUrl(s.trackingUrl),
    status: s.status,
    dispatchedAt: s.dispatchedAt,
    deliveredAt: s.deliveredAt,
    checkpoints: (s.checkpoints ?? []).map((c) => ({ status: c.status, description: c.description, location: c.location, at: c.occurredAt })),
  }));
}

// ── Homepage banners ──────────────────────────────────────────────────────

/* A banner link as a storefront route. The admin types free text, and older
   banners point at an earlier shop's URLs: `/shop` and `/shop?category=x` have
   no route here (the catalogue is `/shop/:slug`), so they are rewritten rather
   than left to 404. Anything that is not a site path or an http(s) address —
   `javascript:`, `//evil.example` — is dropped, and the slide shows no button. */
export function storefrontLink(raw: string | null | undefined): string | null {
  const value = raw?.trim();
  if (!value) return null;
  if (/^https?:\/\//i.test(value)) return value;
  if (!value.startsWith('/') || value.startsWith('//')) return null;

  const url = new URL(value, 'https://storefront.invalid');
  let path = url.pathname.replace(/\/+$/, '') || '/';
  if (path === '/shop') {
    const category = url.searchParams.get('category')?.trim();
    url.searchParams.delete('category');
    path = `/shop/${category ? encodeURIComponent(category) : 'all'}`;
  }
  const query = url.searchParams.toString();
  return `${path}${query ? `?${query}` : ''}${url.hash}`;
}

/** Null for a banner with nothing to show (no image). */
export function heroBannerFromApi(b: ApiBanner): HeroBanner | null {
  const image = b.imageUrl?.trim();
  if (!image) return null;
  const heading = b.heading?.trim() ?? '';
  const accent = b.headingAccent?.trim() ?? '';
  return {
    id: b.id,
    image,
    imageMobile: b.mobileImageUrl?.trim() || null,
    focal: b.imagePosition?.trim() || 'center center',
    ground: b.bgColor?.trim() || null,
    // With no heading of its own, the banner's name is the line; the eyebrow
    // would only repeat it.
    eyebrow: heading || accent ? b.title.trim() : '',
    title: heading || (accent ? '' : b.title.trim()),
    accent,
    lede: b.description?.trim() ?? '',
    cta: b.ctaLabel?.trim() || 'Explore',
    to: storefrontLink(b.linkUrl),
  };
}
