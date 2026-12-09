import { useEffect, useState } from 'react';
import { useParams, useSearchParams, Link } from 'react-router-dom';
import type { Product } from '@/data/types';
import { ProductGrid } from '@/components/product/ProductGrid';
import { QuickView } from '@/components/product/QuickView';
import { IconFilter, IconClose, IconCheck } from '@/components/primitives/Icon';
import { Button } from '@/components/primitives/Button';
import { LoadError, ProductGridSkeleton } from '@/components/primitives/States';
import { useBodyLock } from '@/lib/useBodyLock';
import { useQuery } from '@/lib/useQuery';
import { useCategories } from '@/lib/useCategories';
import { useNavVisible } from '@/lib/homeLayout';
import { NotFoundPage } from './NotFoundPage';
import {
  listProducts, listCollections, filterOptions, priceBands, instant,
  SORT_OPTIONS, DEFAULT_SORT, type CategoryInfo, type FilterTag, type ProductQuery, type Sort,
} from '@/api/catalogue';

/* Tags are grouped by what they describe, the same words the product page uses. */
const TAG_TYPES: Record<string, string> = { occasion: 'Occasion', fabric: 'Fabric', colour: 'Colour', style: 'Style', other: 'Details' };

/* 24 divides into the grid's two and three columns, so a "load more" page
   joins the previous one without a ragged row between them. */
const PAGE = 24;

export function CollectionPage() {
  const { slug = 'all' } = useParams();
  const [params] = useSearchParams();
  const search = params.get('q')?.trim() ?? '';
  /* Keyed: moving to another category or search starts with clear filters,
     rather than carrying a size that may not exist there. */
  return <Listing key={`${slug}|${search}`} slug={slug} search={search} />;
}

function Listing({ slug, search }: { slug: string; search: string }) {
  const categories = useCategories();
  /* The tag lives in the URL rather than in state, so a tag on the product
     page can link straight to its pieces (/shop/all?tag=…) and the choice
     survives a reload. It is left out of the Listing key on purpose: picking
     a tag must not throw away the size or price already chosen. */
  const [params, setParams] = useSearchParams();
  /* Only a well-formed id reaches the API (its `tagId` is a UUID): a mangled
     ?tag= used to fail the whole listing with "did not load" and a Retry that
     could never succeed. A bad value is simply ignored. */
  const rawTag = params.get('tag')?.trim() ?? '';
  const tagId = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(rawTag) ? rawTag : '';
  const setTagId = (v: string) => setParams((prev) => {
    const next = new URLSearchParams(prev);
    if (v) next.set('tag', v); else next.delete('tag');
    return next;
  }, { replace: true });
  const collections = useQuery('collections', listCollections, { initial: instant?.collections() });
  const filters = useQuery(`filters:${slug}`, () => filterOptions(slug), { initial: instant?.filters(slug) });

  const category = categories.all.find((c) => c.slug === slug);
  /* /shop/new is a view over the newest pieces rather than a category, so it
     has no entry in categories and needs its own heading and blurb. */
  const isNew = slug === 'new';
  /* Hidden with the homepage section (lib/homeLayout.ts) — but never while
     someone is on /shop/new, which would leave the current page unmarked. */
  const navVisible = useNavVisible();
  const heading = search ? `Results for “${search}”` : isNew ? 'New arrivals' : (category?.name ?? 'The full collection');
  const blurb = search ? 'Pieces whose name matches your search.'
    : isNew ? 'The most recent pieces off the frame and the loom.'
    : (category?.tagline || 'Everything currently made, in stock or on the frame.');

  const [quick, setQuick] = useState<Product | null>(null);
  const [sort, setSort] = useState<Sort>(DEFAULT_SORT);
  const [band, setBand] = useState('');
  const [size, setSize] = useState('');
  const [colour, setColour] = useState('');
  const [pages, setPages] = useState(1);
  const [filtersOpen, setFiltersOpen] = useState(false);
  useBodyLock(filtersOpen);
  /* The filter drawer is a modal dialog: Escape closes it. */
  useEffect(() => {
    if (!filtersOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setFiltersOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [filtersOpen]);

  const bands = priceBands(filters.data?.minPrice ?? null, filters.data?.maxPrice ?? null);
  const priceBand = bands.find((b) => b.label === band);
  const query: ProductQuery = {
    category: slug, search: search || undefined, sort,
    minPrice: priceBand?.min, maxPrice: priceBand?.max,
    size: size || undefined, colour: colour || undefined, tagId: tagId || undefined,
    limit: PAGE,
  };
  const first = useQuery(`products:${JSON.stringify({ ...query, page: 1 })}`, () => listProducts({ ...query, page: 1 }),
    { initial: instant?.list({ ...query, page: 1 }) });

  /* Any change to the filters goes back to page one. */
  const change = <T,>(set: (v: T) => void) => (v: T) => { set(v); setPages(1); };
  const pick = (current: string, set: (v: string) => void) => (v: string) => change(set)(current === v ? '' : v);
  const clearAll = () => { setBand(''); setSize(''); setColour(''); setTagId(''); setPages(1); };
  const activeCount = [band, size, colour, tagId].filter(Boolean).length;
  const tagGroups = groupTags(filters.data?.tags ?? []);
  const pickTag = (v: string) => { setTagId(tagId === v ? '' : v); setPages(1); };

  const total = first.data?.total ?? 0;
  const totalPages = first.data?.totalPages ?? 1;

  /* An element, not a component defined in render: a new component type on
     every render made React remount the panel on each pick, throwing away
     keyboard focus (and the mobile drawer's scroll position). */
  const filterPanel = (
    <div className="stack-lg">
      {bands.length > 0 && (
        <FilterList legend="Price" options={bands.map((b) => b.label)} selected={band} onPick={pick(band, setBand)} />
      )}
      {(filters.data?.sizes.length ?? 0) > 0 && (
        <FilterList legend="Size" options={filters.data!.sizes} selected={size} onPick={pick(size, setSize)} />
      )}
      {(filters.data?.colours.length ?? 0) > 0 && (
        <FilterList legend="Colour" options={filters.data!.colours} selected={colour} onPick={pick(colour, setColour)} />
      )}
      {tagGroups.map(([type, tags]) => (
        <FilterList key={type} legend={type} options={tags.map((t) => t.id)} labelOf={(v) => tags.find((t) => t.id === v)?.name ?? v}
                    selected={tagId} onPick={pickTag} />
      ))}

      <fieldset className="filter-group">
        <legend className="field-label">Category</legend>
        <ul className="stack-xs" style={{ marginTop: '0.75rem' }}>
          <li><CategoryLink to="/shop/all" on={slug === 'all' && !search}>All pieces</CategoryLink></li>
          {(isNew || navVisible('/shop/new')) && <li><CategoryLink to="/shop/new" on={isNew}>New arrivals</CategoryLink></li>}
          <CategoryTree nodes={categories.top} all={categories.all} current={slug} />
        </ul>
      </fieldset>

      {(collections.data?.length ?? 0) > 0 && (
        <fieldset className="filter-group">
          <legend className="field-label">Collections</legend>
          <ul className="stack-xs" style={{ marginTop: '0.75rem' }}>
            {collections.data!.map((c) => (
              <li key={c.slug}><Link to={`/collections/${c.slug}`} className="t-sm link-quiet">{c.name}</Link></li>
            ))}
          </ul>
        </fieldset>
      )}

      {activeCount > 0 && <button className="eyebrow link-quiet" onClick={clearAll} style={{ color: 'var(--color-accent)' }}>Clear all filters</button>}
    </div>
  );

  /* A slug that is neither a view (all, new) nor a category is a mistyped or
     retired URL — the 404, not an empty "full collection". Decided only once
     the categories have loaded, so nothing flashes while they arrive and a
     failed load still shows the page. */
  if (slug !== 'all' && !isNew && categories.data && !category) return <NotFoundPage />;

  return (
    <>
      {/* collection header — [EOI] centred title over a tinted band */}
      <header className="scheme-alabaster" style={{ paddingBlock: 'clamp(2.5rem, 6vw, 4.5rem)', borderBottom: '1px solid var(--color-line)' }}>
        <div className="container" style={{ textAlign: 'center' }}>
          <nav className="eyebrow" aria-label="Breadcrumb" style={{ marginBottom: '1rem' }}>
            <Link to="/" className="link-quiet">Home</Link> <span aria-hidden="true">/</span> {search ? 'Search' : heading}
          </nav>
          <h1 className="t-display">{heading}</h1>
          <p className="t-lead measure" style={{ margin: '1rem auto 0' }}>{blurb}</p>
        </div>
      </header>

      {/* toolbar */}
      <div style={{ position: 'sticky', top: 0, zIndex: 'var(--z-sticky)', background: 'var(--color-canvas)', borderBottom: '1px solid var(--color-line)' }}>
        <div className="container cluster" style={{ justifyContent: 'space-between', paddingBlock: '0.85rem' }}>
          <button className="eyebrow cluster hide-lg" style={{ gap: '0.5rem', color: 'var(--color-ink)' }} onClick={() => setFiltersOpen(true)}>
            <IconFilter size={16} /> Filter{activeCount > 0 && ` (${activeCount})`}
          </button>
          <p className="eyebrow show-lg" aria-live="polite">{first.data ? `${total} ${total === 1 ? 'piece' : 'pieces'}` : ' '}</p>
          <div className="cluster" style={{ gap: '0.75rem' }}>
            <label className="eyebrow" htmlFor="sort">Sort</label>
            <select id="sort" className="select" value={sort} onChange={(e) => change(setSort)(e.target.value as Sort)}
                    style={{ width: 'auto', padding: '0.5rem 2.5rem 0.5rem 0.75rem', fontSize: 'var(--text-xs)' }}>
              {SORT_OPTIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </div>
        </div>
      </div>

      <div className="container section">
        <div className="collection-layout">
          <aside className="collection-filters show-md" aria-label="Filters">{filterPanel}</aside>
          <div>
            {first.loading ? <ProductGridSkeleton count={6} />
              : first.error ? <LoadError error={first.error} onRetry={first.reload} title="The collection did not load" />
              : total === 0 ? (
                <div className="stack-md" style={{ textAlign: 'center', paddingBlock: '5rem' }}>
                  <h2 className="t-h3">{activeCount ? 'Nothing matches those filters' : search ? 'Nothing matches that search' : 'Nothing here yet'}</h2>
                  <p className="t-sm" style={{ color: 'var(--color-ink-muted)' }}>
                    {activeCount ? 'Try widening the price range.' : search ? 'Try a shorter word, or browse the full collection.' : 'New pieces are on the frame.'}
                  </p>
                  <div>
                    {activeCount ? <Button variant="secondary" onClick={clearAll}>Clear filters</Button>
                      : <Link to="/shop/all" className="btn btn-secondary">Browse the collection</Link>}
                  </div>
                </div>
              ) : (
                <>
                  <ProductGrid products={first.data!.items} columns={3} onQuickView={setQuick} />
                  {Array.from({ length: pages - 1 }, (_, i) => (
                    <MorePage key={i + 2} query={query} page={i + 2} onQuickView={setQuick} />
                  ))}
                  {pages < totalPages && (
                    <div style={{ textAlign: 'center', paddingTop: 'var(--section-y)' }}>
                      <Button variant="secondary" onClick={() => setPages((n) => n + 1)}>Show more pieces</Button>
                    </div>
                  )}
                </>
              )}
          </div>
        </div>
      </div>

      {filtersOpen && (
        <>
          <div className="backdrop" onClick={() => setFiltersOpen(false)} />
          <div className="drawer drawer-left" role="dialog" aria-modal="true" aria-label="Filters">
            <div className="drawer__head">
              <p className="eyebrow">Filter</p>
              <button className="icon-btn" onClick={() => setFiltersOpen(false)} aria-label="Close filters" autoFocus><IconClose /></button>
            </div>
            <div className="drawer__body">{filterPanel}</div>
            <div className="drawer__foot">
              <Button block onClick={() => setFiltersOpen(false)}>Show {total} pieces</Button>
            </div>
          </div>
        </>
      )}

      <QuickView product={quick} onClose={() => setQuick(null)} />
    </>
  );
}

function MorePage({ query, page, onQuickView }: { query: ProductQuery; page: number; onQuickView: (p: Product) => void }) {
  const q = useQuery(`products:${JSON.stringify({ ...query, page })}`, () => listProducts({ ...query, page }),
    { initial: instant?.list({ ...query, page }) });
  return (
    <div className="grid-more">
      {q.loading ? <ProductGridSkeleton count={3} />
        : q.error ? <LoadError error={q.error} onRetry={q.reload} />
        : <ProductGrid products={q.data!.items} columns={3} onQuickView={onQuickView} />}
    </div>
  );
}

/* Single choice per facet: the API filters on one price range, one size,
   one colour and one tag, and a checkbox that looked multi-select but was not
   would lie. */
function FilterList({ legend, options, selected, onPick, labelOf }: {
  legend: string; options: string[]; selected: string; onPick: (v: string) => void;
  /** display text for an option whose value is an id */
  labelOf?: (v: string) => string;
}) {
  return (
    <fieldset className="filter-group">
      <legend className="field-label">{legend}</legend>
      <ul className="stack-xs" style={{ marginTop: '0.75rem' }}>
        {options.map((o) => (
          <li key={o}>
            <label className="cluster t-sm" style={{ gap: '0.65rem', cursor: 'pointer' }}>
              <input type="checkbox" className="checkbox" checked={selected === o} onChange={() => onPick(o)} />
              {labelOf ? labelOf(o) : o}
            </label>
          </li>
        ))}
      </ul>
    </fieldset>
  );
}

function groupTags(tags: FilterTag[]): [string, FilterTag[]][] {
  const groups = new Map<string, FilterTag[]>();
  for (const t of tags) {
    const label = TAG_TYPES[t.type] ?? 'Details';
    groups.set(label, [...(groups.get(label) ?? []), t]);
  }
  return [...groups];
}

/* Top-level categories, with a branch opened only along the way to the one
   being viewed — the full tree would bury the list in sub-categories. */
function CategoryTree({ nodes, all, current, depth = 0 }: {
  nodes: CategoryInfo[]; all: CategoryInfo[]; current: string; depth?: number;
}) {
  const contains = (c: CategoryInfo): boolean =>
    c.slug === current || all.some((k) => k.parentId === c.id && contains(k));
  return (
    <>
      {nodes.map((c) => {
        const children = depth < 4 ? all.filter((k) => k.parentId === c.id) : [];
        return (
          <li key={c.slug} style={depth ? { paddingLeft: `${depth * 0.85}rem` } : undefined}>
            <CategoryLink to={`/shop/${c.slug}`} on={current === c.slug}>{c.name}</CategoryLink>
            {children.length > 0 && contains(c) && (
              <ul className="stack-xs" style={{ marginTop: '0.5rem' }}>
                <CategoryTree nodes={children} all={all} current={current} depth={depth + 1} />
              </ul>
            )}
          </li>
        );
      })}
    </>
  );
}

function CategoryLink({ to, on, children }: { to: string; on: boolean; children: React.ReactNode }) {
  return (
    <Link to={to} className="t-sm cluster" style={{ gap: '0.5rem', color: on ? 'var(--color-ink)' : undefined }} aria-current={on ? 'page' : undefined}>
      {on && <IconCheck size={14} />} {children}
    </Link>
  );
}
