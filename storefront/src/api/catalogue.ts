import { api, isApiError } from './client';
import { heroBannerFromApi, productFromApi, productFromCard, sortSizes } from './mappers';
import type {
  ApiBanner, ApiCard, ApiCategory, ApiHomeSection, ApiCollection, ApiCollectionSummary, ApiFilterOptions, ApiPage, ApiProduct, ApiReview, ApiSizeChartRow, ApiSuggest,
} from './types';
import type { HeroBanner, Product } from '@/data/types';
import { API_ENABLED } from '@/lib/config';
import {
  products as MOCK, categories as MOCK_CATEGORIES, collections as MOCK_COLLECTIONS,
  getProduct as mockProduct, related as mockRelated, newArrivals, bestsellers, uniqueById,
} from '@/data/products';

/* The catalogue, whichever store is behind it (see lib/config.ts). Pages call
   these and never branch on the mode themselves; the preview implementations
   at the bottom reproduce what the design build did with src/data. */

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  totalPages: number;
}

export type Sort = 'featured' | 'newest' | 'popular' | 'price_asc' | 'price_desc' | 'rating';

/* The API sorts by what it can measure; the designed catalogue by what it was
   written with. Each mode offers only sorts that mean something in it. */
export const SORT_OPTIONS: [Sort, string][] = API_ENABLED
  ? [['newest', 'Newest'], ['popular', 'Most popular'], ['price_asc', 'Price: low to high'], ['price_desc', 'Price: high to low']]
  : [['featured', 'Featured'], ['newest', 'Newest'], ['price_asc', 'Price: low to high'], ['price_desc', 'Price: high to low'], ['rating', 'Best rated']];
export const DEFAULT_SORT: Sort = SORT_OPTIONS[0][0];

export interface ProductQuery {
  /** a category slug, or the views 'all' and 'new' */
  category?: string;
  search?: string;
  sort?: Sort;
  minPrice?: number;
  maxPrice?: number;
  size?: string;
  colour?: string;
  /** a tag id — tags have no slug */
  tagId?: string;
  page?: number;
  limit?: number;
}

export interface CategoryInfo {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  /** null for a top-level category — only those go in the menu and the tiles */
  parentId: string | null;
  /** the admin's upload, when there is one; designed art stands in otherwise */
  imageUrl: string | null;
}

/** The menu's categories: top level only, in the admin's display order. */
export const topCategories = (all: CategoryInfo[] | undefined) => (all ?? []).filter((c) => !c.parentId);

export interface FilterTag {
  id: string;
  name: string;
  type: string;
}

export interface FilterOptions {
  sizes: string[];
  colours: string[];
  tags: FilterTag[];
  minPrice: number | null;
  maxPrice: number | null;
}

export interface CollectionInfo {
  slug: string;
  name: string;
  description: string;
  productCount: number;
  /** the admin's cover image, when there is one */
  imageUrl: string | null;
}

export interface Review {
  id: string;
  rating: number;
  comment: string | null;
  createdAt: string;
}

export interface Suggestions {
  products: Product[];
  categories: { name: string; slug: string }[];
}

const notFound = (e: unknown) => isApiError(e) && (e.status === 404 || e.status === 400);
const isView = (c?: string) => !c || c === 'all' || c === 'new';

// ── Products ──────────────────────────────────────────────────────────────

export async function listProducts(q: ProductQuery): Promise<Page<Product>> {
  if (!API_ENABLED) return preview.list(q);
  const sort = q.sort === 'featured' || q.sort === 'rating' ? undefined : q.sort;
  const res = await api<ApiPage<ApiProduct>>('/products', {
    auth: false,
    query: {
      /* Always. GET /products serves the admin list too, and without this a
         draft or archived product would reach the shop window. */
      status: 'published',
      categorySlug: isView(q.category) ? undefined : q.category,
      search: q.search?.trim() || undefined,
      sort: q.category === 'new' && !sort ? 'newest' : sort,
      minPrice: q.minPrice, maxPrice: q.maxPrice, size: q.size, colour: q.colour, tagId: q.tagId,
      page: q.page ?? 1, limit: q.limit ?? 24,
    },
  });
  return { items: res.items.map(productFromApi), total: res.total, page: res.page, totalPages: res.totalPages };
}

/** Published product by slug, with variants, parameters and tags. Null when there is none. */
export async function getProduct(slug: string): Promise<Product | null> {
  if (!API_ENABLED) return preview.product(slug);
  try {
    return productFromApi(await api<ApiProduct>(`/products/slug/${encodeURIComponent(slug)}`, { auth: false }));
  } catch (e) {
    if (notFound(e)) return null;
    throw e;
  }
}

/** By id — for wishlists, which store ids. Unpublished products read as missing. */
export async function getProductById(id: string): Promise<Product | null> {
  if (!API_ENABLED) return preview.productById(id);
  try {
    const p = await api<ApiProduct>(`/products/${encodeURIComponent(id)}`, { auth: false });
    return p.status === 'published' ? productFromApi(p) : null;
  } catch (e) {
    if (notFound(e)) return null;
    throw e;
  }
}

/** FR-2.5 — same category, then shared tags, then newest. Never empty for a live catalogue. */
export async function relatedProducts(product: Product, limit = 4): Promise<Product[]> {
  if (!API_ENABLED) return preview.related(product, limit);
  const cards = await api<ApiCard[]>(`/products/${product.id}/related`, { auth: false, query: { limit } });
  return cards.map((c) => productFromCard(c));
}

/** The two homepage rails, with nothing repeated across them. */
export async function homeRails(size: number): Promise<{ first: Product[]; second: Product[] }> {
  if (!API_ENABLED) return preview.home(size);
  const [newest, popular] = await Promise.all([
    listProducts({ sort: 'newest', limit: size }),
    listProducts({ sort: 'popular', limit: size * 2 }),
  ]);
  const shown = new Set(newest.items.map((p) => p.id));
  return { first: newest.items, second: popular.items.filter((p) => !shown.has(p.id)).slice(0, size) };
}

// ── Search & filters ──────────────────────────────────────────────────────

/** FR-2.2 auto-suggest. Terms under two characters return nothing, as the API does. */
export async function suggest(term: string, signal?: AbortSignal): Promise<Suggestions> {
  const q = term.trim();
  if (q.length < 2) return { products: [], categories: [] };
  if (!API_ENABLED) return preview.suggest(q);
  const res = await api<ApiSuggest>('/products/suggest', { auth: false, query: { q, limit: 6 }, signal });
  return { products: res.products.map((c) => productFromCard(c)), categories: res.categories.map(({ name, slug }) => ({ name, slug })) };
}

/** What the filter panel may offer — only values that match at least one live product. */
export async function filterOptions(category?: string): Promise<FilterOptions> {
  if (!API_ENABLED) return preview.filters(category);
  const res = await api<ApiFilterOptions>('/products/filters', { auth: false, query: { categorySlug: isView(category) ? undefined : category } });
  return { ...res, tags: res.tags ?? [] };
}

export interface PriceBand {
  label: string;
  min?: number;
  max?: number;
}

const inrShort = (n: number) => `₹${n.toLocaleString('en-IN')}`;

/* Price bands are derived from the live range rather than hard-coded, so a
   catalogue of ₹2,000 kurtas is not offered "Above ₹1,00,000". The preview
   keeps the bands it was designed with. Maxima are inclusive on the API, so a
   band ends a paisa short of the next one's floor. */
const LADDER = [1000, 2000, 2500, 3000, 4000, 5000, 7500, 10000, 12500, 15000, 20000, 25000, 30000, 40000, 50000, 75000, 100000, 150000, 200000, 300000];
export function priceBands(min: number | null, max: number | null): PriceBand[] {
  const cuts: number[] = API_ENABLED ? [] : [25000, 50000, 100000];
  if (API_ENABLED) {
    if (min == null || max == null || max <= min) return [];
    const lo = Math.max(min, 1);
    for (const k of [1, 2, 3]) {
      const target = lo * Math.pow(max / lo, k / 4);
      const nearest = LADDER.reduce((best, n) => (Math.abs(Math.log(n / target)) < Math.abs(Math.log(best / target)) ? n : best));
      if (nearest > min && nearest < max && (cuts.length === 0 || nearest > cuts[cuts.length - 1])) cuts.push(nearest);
    }
    if (cuts.length === 0) return [];
  }
  const bands: PriceBand[] = [{ label: `Under ${inrShort(cuts[0])}`, max: cuts[0] - 0.01 }];
  for (let i = 1; i < cuts.length; i++) {
    bands.push({ label: `${inrShort(cuts[i - 1])} – ${inrShort(cuts[i])}`, min: cuts[i - 1], max: cuts[i] - 0.01 });
  }
  bands.push({ label: `Above ${inrShort(cuts[cuts.length - 1])}`, min: cuts[cuts.length - 1] });
  return bands;
}

// ── Categories & collections ──────────────────────────────────────────────

/** Every active category, in the admin's display order. Sub-categories are
    included so a page reached by one (from search) can still name it; the menu
    and tiles take topCategories() of this. */
export async function listCategories(): Promise<CategoryInfo[]> {
  if (!API_ENABLED) return preview.categories();
  const res = await api<ApiPage<ApiCategory>>('/categories', { auth: false, query: { page: 1, limit: 100 } });
  /* The designed taglines stand in for a category that has no description yet. */
  const designed = new Map<string, string>(MOCK_CATEGORIES.map((c) => [c.slug, c.tagline]));
  return res.items.map((c) => ({
    id: c.id,
    slug: c.slug,
    name: c.name,
    tagline: c.description?.trim() || designed.get(c.slug) || '',
    parentId: c.parentId,
    imageUrl: c.imageUrl?.trim() || null,
  }));
}

/** Published piece count per category slug, for the homepage tiles. */
export async function categoryCounts(slugs: string[]): Promise<Record<string, number>> {
  if (!API_ENABLED) return preview.counts(slugs);
  const pages = await Promise.all(slugs.map((s) => listProducts({ category: s, limit: 1 })));
  return Object.fromEntries(slugs.map((s, i) => [s, pages[i].total]));
}

/** FR-2.1 — live collections: active and inside their date window. */
export async function listCollections(): Promise<CollectionInfo[]> {
  if (!API_ENABLED) return preview.collections();
  const rows = await api<ApiCollectionSummary[]>('/collections', { auth: false });
  return rows.map((c) => ({
    slug: c.slug, name: c.name, description: c.description ?? '', productCount: Number(c.productCount) || 0, imageUrl: c.imageUrl?.trim() || null,
  }));
}

/** One live collection, products in the curated order. Null when it is not live. */
export async function getCollection(slug: string): Promise<{ info: CollectionInfo; products: Product[] } | null> {
  if (!API_ENABLED) return preview.collection(slug);
  try {
    const c = await api<ApiCollection>(`/collections/${encodeURIComponent(slug)}`, { auth: false });
    const products = c.products.map((p) => productFromCard(p));
    return { info: { slug: c.slug, name: c.name, description: c.description ?? '', productCount: products.length, imageUrl: c.imageUrl?.trim() || null }, products };
  } catch (e) {
    if (notFound(e)) return null;
    throw e;
  }
}

// ── Homepage (FR-13.4) ────────────────────────────────────────────────────

/* The homepage's sections in the designed order. Each key is a block of JSX in
   HomePage; the admin reorders or hides them (Homepage Layout) but cannot add
   one. The hero is not here: it is the page header and always comes first.
   ⚠️ Keep in step with the keys seeded by the backend migration
   2026-10-20-m4-admin-panel.sql. */
export const HOME_SECTIONS = [
  'marquee', 'newArrivals', 'craftStory', 'categories', 'manifesto', 'mostRequested',
  'countdown', 'atelierStory', 'promoTrio', 'valueProps', 'testimonials', 'journal',
] as const;
export type HomeSection = typeof HOME_SECTIONS[number];

const isHomeSection = (k: string): k is HomeSection => (HOME_SECTIONS as readonly string[]).includes(k);

/* Keys from the first layout seed, which named blocks of an earlier shop UI.
   An API still answering with them has not had the M4 migration, so its
   layout says nothing about this page — draw the designed order instead of
   the two sections whose names happen to match. */
const LEGACY_SECTIONS = new Set(['features', 'howItWorks', 'cta']);

/** The admin's homepage: visible sections in their order. */
export async function homeLayout(): Promise<HomeSection[]> {
  if (!API_ENABLED) return preview.homeLayout();
  try {
    const rows = await api<ApiHomeSection[]>('/homepage/sections', { auth: false });
    if (rows.some((r) => LEGACY_SECTIONS.has(r.sectionKey))) return [...HOME_SECTIONS];
    // Unknown keys are skipped (a section added on the server before this
    // build knows how to draw it); a repeated key is drawn once.
    return [...new Set(rows.map((r) => r.sectionKey).filter(isHomeSection))];
  } catch (e) {
    // An API from before layouts existed: the designed page, not an empty one.
    if (notFound(e)) return [...HOME_SECTIONS];
    throw e;
  }
}

/** The admin's active hero banners, in order. Empty means "use the designed slides". */
export async function heroBanners(): Promise<HeroBanner[]> {
  if (!API_ENABLED) return preview.heroBanners();
  const rows = await api<ApiBanner[]>('/banners', { auth: false, query: { position: 'hero' } });
  return rows.map(heroBannerFromApi).filter((b): b is HeroBanner => b !== null);
}

// ── Size charts ───────────────────────────────────────────────────────────

export const SIZE_MEASURES = ['chest', 'waist', 'hip', 'shoulder', 'sleeve', 'length'] as const;
export type SizeMeasure = typeof SIZE_MEASURES[number];

/** One size of a category's chart; measurements in inches, null when not given. */
export interface SizeChartRow {
  id: string;
  categoryId: string | null;
  label: string;
  values: Record<SizeMeasure, number | null>;
}

/** Every size chart the admin keeps, in their order. One small table, read once. */
export async function sizeCharts(): Promise<SizeChartRow[]> {
  if (!API_ENABLED) return preview.sizeCharts();
  const rows = await api<ApiSizeChartRow[]>('/size-charts', { auth: false });
  const num = (v: string | null) => (v == null || v === '' || Number.isNaN(Number(v)) ? null : Number(v));
  return [...rows]
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((r) => ({
      id: r.id,
      categoryId: r.categoryId,
      label: r.label,
      values: Object.fromEntries(SIZE_MEASURES.map((k) => [k, num(r[k])])) as Record<SizeMeasure, number | null>,
    }));
}

/* The chart for a category — its own, else the nearest ancestor's, so a piece
   filed under "Sherwani › Wedding" uses the Sherwani chart. Empty when no
   category up the tree has one. */
export function chartFor(categoryId: string | undefined, rows: SizeChartRow[], categories: CategoryInfo[]): SizeChartRow[] {
  const byId = new Map(categories.map((c) => [c.id, c]));
  for (let at = categoryId ? byId.get(categoryId) : undefined, hops = 0; at && hops <= categories.length; hops++) {
    const own = rows.filter((r) => r.categoryId === at!.id);
    if (own.length) return own;
    at = at.parentId ? byId.get(at.parentId) : undefined;
  }
  return [];
}

// ── Reviews ───────────────────────────────────────────────────────────────

/** Approved reviews only — the API holds back anything still in moderation. */
export async function productReviews(productId: string): Promise<Review[]> {
  if (!API_ENABLED) return [];
  const rows = await api<ApiReview[]>(`/reviews/product/${productId}`, { auth: false });
  return rows.map(({ id, rating, comment, createdAt }) => ({ id, rating, comment, createdAt }));
}

/** Goes to moderation; it appears on the product once staff approve it. */
export async function submitReview(productId: string, rating: number, comment: string) {
  await api('/reviews', { method: 'POST', body: { productId, rating, comment: comment.trim() || undefined } });
}

// ── Preview implementation ────────────────────────────────────────────────

const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

const preview = {
  list(q: ProductQuery): Page<Product> {
    const page = q.page ?? 1;
    const limit = q.limit ?? 24;
    let out = !q.category || q.category === 'all' ? [...MOCK]
            : q.category === 'new' ? MOCK.filter((p) => p.labels.includes('new'))
            : MOCK.filter((p) => p.category === q.category);
    const term = q.search?.trim().toLowerCase();
    if (term) out = out.filter((p) => p.title.toLowerCase().includes(term) || p.subtitle.toLowerCase().includes(term));
    if (q.minPrice !== undefined) out = out.filter((p) => p.price >= q.minPrice!);
    if (q.maxPrice !== undefined) out = out.filter((p) => p.price <= q.maxPrice!);
    if (q.size) out = out.filter((p) => p.sizes.values.some((v) => v.value === q.size));
    if (q.colour) out = out.filter((p) => p.colors.some((c) => c.name === q.colour));
    if (q.tagId) out = out.filter((p) => p.tags?.some((t) => t.id === q.tagId));
    switch (q.sort) {
      case 'price_asc':  out.sort((a, b) => a.price - b.price); break;
      case 'price_desc': out.sort((a, b) => b.price - a.price); break;
      case 'rating':     out.sort((a, b) => b.rating - a.rating); break;
      case 'popular':    out.sort((a, b) => b.reviewCount - a.reviewCount); break;
      case 'newest':     out.sort((a, b) => Number(b.labels.includes('new')) - Number(a.labels.includes('new'))); break;
      default: break;
    }
    const total = out.length;
    return { items: out.slice((page - 1) * limit, page * limit), total, page, totalPages: Math.max(1, Math.ceil(total / limit)) };
  },
  product: (slug: string) => mockProduct(slug) ?? null,
  productById: (id: string) => MOCK.find((p) => p.id === id) ?? null,
  related: (product: Product, limit = 4) => mockRelated(product, limit),
  home(size: number) {
    /* Unchanged from the design build: new arrivals first, then bestsellers,
       and nothing repeats across the two rails. */
    const first = uniqueById([...newArrivals(), ...MOCK]).slice(0, size);
    const shown = new Set(first.map((p) => p.id));
    const second = uniqueById([...bestsellers().filter((p) => !shown.has(p.id)), ...MOCK.filter((p) => !shown.has(p.id))]).slice(0, size);
    return { first, second };
  },
  suggest(q: string): Suggestions {
    const t = q.toLowerCase();
    return {
      products: MOCK.filter((p) => p.title.toLowerCase().includes(t)).slice(0, 6),
      categories: MOCK_CATEGORIES.filter((c) => c.name.toLowerCase().includes(t)).map(({ name, slug }) => ({ name, slug })),
    };
  },
  filters(category?: string): FilterOptions {
    const pool = isView(category) ? MOCK : MOCK.filter((p) => p.category === category);
    const prices = pool.map((p) => p.price);
    return {
      sizes: sortSizes([...new Set(pool.flatMap((p) => p.sizes.values.map((v) => v.value)))]),
      colours: [...new Set(pool.flatMap((p) => p.colors.map((c) => c.name)))].sort(),
      tags: [...new Map(pool.flatMap((p) => p.tags ?? []).map((t) => [t.id, t])).values()],
      minPrice: prices.length ? Math.min(...prices) : null,
      maxPrice: prices.length ? Math.max(...prices) : null,
    };
  },
  categories: (): CategoryInfo[] => MOCK_CATEGORIES.map(({ slug, name, tagline }) => ({ id: slug, slug, name, tagline, parentId: null, imageUrl: null })),
  /* The designed catalogue has no size charts; the guide says so and points
     at made-to-measure rather than inventing numbers. */
  sizeCharts: (): SizeChartRow[] => [],
  /* The design build: every section in the designed order, the designed hero. */
  homeLayout: (): HomeSection[] => [...HOME_SECTIONS],
  heroBanners: (): HeroBanner[] => [],
  counts: (slugs: string[]) => Object.fromEntries(slugs.map((s) => [s, MOCK.filter((p) => p.category === s).length])),
  collections: (): CollectionInfo[] => MOCK_COLLECTIONS.map((name) => ({
    slug: slugify(name), name, description: '', productCount: MOCK.filter((p) => p.collection === name).length, imageUrl: null,
  })),
  collection(slug: string) {
    const name = MOCK_COLLECTIONS.find((n) => slugify(n) === slug);
    if (!name) return null;
    const items = MOCK.filter((p) => p.collection === name);
    return { info: { slug, name, description: '', productCount: items.length, imageUrl: null }, products: items };
  },
};

/** Preview mode's answers, synchronously — passed as `initial` to useQuery so
    the designed pages paint on first render exactly as they did before the
    API existed. Undefined in API mode, where there is nothing to know yet. */
export const instant = API_ENABLED ? undefined : preview;
