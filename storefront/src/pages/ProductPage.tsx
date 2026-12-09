import { useEffect, useState } from 'react';
import { useParams, Link, Navigate } from 'react-router-dom';
import type { Product, ProductTag } from '@/data/types';
import { shotsFor } from '@/data/productImages';
import { ProductImage } from '@/components/product/ProductImage';
import { SIZES } from '@/lib/image';
import { Price } from '@/components/primitives/Price';
import { Rating } from '@/components/primitives/Rating';
import { Button } from '@/components/primitives/Button';
import { ProductGrid } from '@/components/product/ProductGrid';
import { VariantOptions, useBuyOptions, sizedLine, addLabel } from '@/components/product/VariantOptions';
import { Reviews, reviewSummary } from '@/components/product/Reviews';
import { SizeGuideDrawer, useProductChart } from '@/components/product/SizeChart';
import { SectionHead } from '@/components/primitives/SectionHead';
import { LoadError, PageLoading } from '@/components/primitives/States';
import { IconHeart, IconTruck, IconReturn, IconNeedle, IconDown } from '@/components/primitives/Icon';
import { addToBag } from '@/lib/bag';
import { useWishlist } from '@/lib/useWishlist';
import { useQuery } from '@/lib/useQuery';
import { getProduct, instant, productReviews, relatedProducts } from '@/api/catalogue';
import { leadTimeCopy } from '@/lib/utils';
import { exchangePolicyLine, usePublicSettings, useShippingCopy } from '@/lib/shopSettings';
import { API_ENABLED } from '@/lib/config';

export function ProductPage() {
  const { slug = '' } = useParams();
  const q = useQuery(`product:${slug}`, () => getProduct(slug), { initial: instant?.product(slug) });

  if (q.loading) return <PageLoading label="Loading the piece" />;
  if (q.error) return <div className="container"><LoadError error={q.error} onRetry={q.reload} title="This piece did not load" /></div>;
  if (!q.data) return <Navigate to="/shop/all" replace />;
  /* Keyed, so colour, size and gallery position start fresh per piece. */
  return <ProductView key={q.data.id} product={q.data} />;
}

function ProductView({ product }: { product: Product }) {
  const { has, toggle } = useWishlist();
  const opts = useBuyOptions(product);
  /* The exchange-only policy as the admin has set it (window, on/off); preview
     mode has no settings and shows the policy without a day count. */
  const shopSettings = usePublicSettings();
  /* The live store states its own India zone; the designed promise stays for
     the preview build only (it never computed duties, so neither copy claims them). */
  const ship = useShippingCopy();
  const exchangeWindowDays = shopSettings?.exchangeEnabled === false ? 0 : (shopSettings?.exchangeWindowDays ?? 0);
  const [active, setActive] = useState(0);
  const [qty, setQty] = useState(1);
  /* The size chart opens beside the size picker rather than on another page,
     so the size being weighed up stays selected. Only when one exists. */
  const chart = useProductChart(product);
  const [chartOpen, setChartOpen] = useState(false);

  const api = product.source === 'api';
  const reviews = useQuery(api ? `reviews:${product.id}` : null, () => productReviews(product.id));
  const related = useQuery(`related:${product.id}`, () => relatedProducts(product), { initial: instant?.related(product) });

  const wished = has(product.id);
  const custom = product.allowsCustomStitching !== false;
  /* However many shots exist for this piece — one photograph, two, or the
     placeholder pair. No padding out with duplicates: a repeated thumbnail
     reads as a broken gallery. */
  const gallery = shotsFor(product, Infinity, opts.color);
  /* Picking a colour swaps the gallery to that colour's photos; start it on
     the first one rather than wherever the previous colour was left. */
  useEffect(() => { setActive(0); }, [opts.color]);
  const rating = api ? reviewSummary(reviews.data) : { value: product.rating, count: product.reviewCount };
  const categoryLabel = product.categoryName || product.category;
  const lead = product.leadTimeDays !== undefined ? leadTimeCopy(product.leadTimeDays) : '';
  /* Never let the quantity outrun the stock of the chosen variant. */
  const maxQty = opts.variant ? Math.max(1, opts.variant.stock) : 99;

  const spec = ([['Fabric', product.fabric], ['Craft', product.craft], ['Made in', product.origin],
    ['Set includes', product.includes.join(' · ')], ['Lead time', lead]] as [string, string][]).filter(([, v]) => v);
  const service = ([[IconTruck, ship ? ship.short : API_ENABLED ? '' : 'Complimentary shipping above ₹25,000, worldwide'],
    [IconReturn, shopSettings?.exchangeEnabled === false ? 'Free alterations on made-to-measure'
      : exchangeWindowDays > 0 ? `Exchange within ${exchangeWindowDays} days · free alterations on made-to-measure`
      : 'Exchange-only · free alterations on made-to-measure'],
    [IconNeedle, [product.craft, product.origin].filter(Boolean).join(' · ')]] as [typeof IconTruck, string][]).filter(([, t]) => t);
  const tagGroups = groupTags(product);

  return (
    <>
      <div className="container" style={{ paddingTop: '1.5rem' }}>
        <nav className="eyebrow" aria-label="Breadcrumb">
          <Link to="/" className="link-quiet">Home</Link> <span aria-hidden="true">/</span>{' '}
          {product.category && <>
            {/* capitalize only dresses up a bare slug; a real category name keeps the eyebrow's case */}
            <Link to={`/shop/${product.category}`} className="link-quiet" style={product.categoryName ? undefined : { textTransform: 'capitalize' }}>{categoryLabel}</Link>{' '}
            <span aria-hidden="true">/</span>{' '}
          </>}
          {product.title}
        </nav>
      </div>

      <section className="container section">
        <div className="pdp">
          {/* gallery — sticky stacked column on desktop, swipe rail on mobile */}
          <div className="pdp__gallery">
            <div className="pdp__thumbs show-md">
              {gallery.map((shot, i) => (
                <button key={i} onClick={() => setActive(i)} aria-label={`View image ${i + 1} of ${gallery.length}`}
                        aria-current={i === active}
                        className="media" data-selected={i === active}
                        style={{ aspectRatio: 'var(--ratio-product)', border: i === active ? '1px solid var(--color-ink)' : '1px solid transparent' }}>
                  <ProductImage shot={shot} alt="" sizes="6rem" />
                </button>
              ))}
            </div>
            <div className="pdp__main media media-product">
              <ProductImage shot={gallery[Math.min(active, gallery.length - 1)]}
                            alt={product.title} sizes={SIZES.half} eager />
            </div>
          </div>

          {/* buy column */}
          <div className="pdp__buy">
            <div className="stack-md">
              <div className="stack-xs">
                {product.collection && <p className="eyebrow">{product.collection}</p>}
                <h1 className="t-h1" style={{ marginTop: '0.5rem' }}>{product.title}</h1>
                {product.subtitle && <p className="t-lead">{product.subtitle}</p>}
              </div>

              <div className="cluster" style={{ justifyContent: 'space-between' }}>
                <Price price={opts.price} compareAt={product.compareAt} from={product.priceFrom} className="t-h4" />
                {rating.count > 0 ? (api
                  ? <a href="#reviews" className="link-quiet" aria-label={`Rated ${rating.value} out of 5 from ${rating.count} reviews — read them`}><Rating value={rating.value} count={rating.count} /></a>
                  : <Rating value={rating.value} count={rating.count} />)
                  /* With no reviews yet there was no way to see that reviews
                     exist at all — the section sits below the fold. */
                  : api && reviews.data && <a href="#reviews" className="link t-sm">Write a review</a>}
              </div>
              <p className="t-meta">
                {api ? 'Taxes and shipping calculated at checkout' : 'Inclusive of all taxes'}{lead && ` · ${lead}`}
              </p>

              <hr />

              {opts.sized ? (
                <>
                  <VariantOptions product={product} opts={opts} sizeGuide onSizeGuide={chart.length ? () => setChartOpen(true) : undefined}
                                  customTo={custom ? `/custom/${product.slug}` : undefined} />

                  <div className="cluster" style={{ gap: '0.75rem', flexWrap: 'nowrap' }}>
                    <div className="cluster" style={{ gap: 0, border: '1px solid var(--color-line)', flex: 'none' }}>
                      <button className="icon-btn" style={{ width: '2.75rem', height: '3.1rem' }} onClick={() => setQty(Math.max(1, qty - 1))} aria-label="Decrease quantity">−</button>
                      <span className="t-sm" style={{ minWidth: '2rem', textAlign: 'center' }}>{Math.min(qty, maxQty)}</span>
                      <button className="icon-btn" style={{ width: '2.75rem', height: '3.1rem' }} onClick={() => setQty(Math.min(maxQty, qty + 1))} aria-label="Increase quantity">+</button>
                    </div>
                    <Button block disabled={!opts.canAdd || !product.inStock}
                            onClick={() => void addToBag(sizedLine(product, opts, Math.min(qty, maxQty)))}>
                      {addLabel(product, opts)}
                    </Button>
                    <WishButton wished={wished} onClick={() => toggle(product.id)} />
                  </div>

                  {/* With sizes, made-to-measure is offered beside them (VariantOptions). */}
                  {custom && opts.sizes.length === 0 && <Link to={`/custom/${product.slug}`} className="btn btn-primary btn-block">Order in your measurements</Link>}
                </>
              ) : (
                <div className="stack-sm">
                  <p className="t-sm" style={{ color: 'var(--color-ink-soft)' }}>
                    {custom ? 'This piece is cut to your measurements — there are no standard sizes to choose from.'
                            : 'This piece is not available to order right now.'}
                  </p>
                  <div className="cluster" style={{ gap: '0.75rem', flexWrap: 'nowrap' }}>
                    {custom && <Link to={`/custom/${product.slug}`} className="btn btn-primary btn-block">Order in your measurements</Link>}
                    <WishButton wished={wished} onClick={() => toggle(product.id)} />
                  </div>
                </div>
              )}

              {/* service strip */}
              <ul className="stack-xs" style={{ paddingTop: '0.5rem' }}>
                {service.map(([I, text], i) => (
                  <li key={i} className="cluster t-sm" style={{ gap: '0.65rem', color: 'var(--color-ink-soft)' }}>
                    <span style={{ color: 'var(--color-accent)', flex: 'none' }}><I size={17} /></span>{text}
                  </li>
                ))}
              </ul>

              <hr />

              {/* accordions */}
              <div>
                <Accordion title="The piece" defaultOpen>
                  {product.description && <p className="t-sm" style={{ whiteSpace: 'pre-line' }}>{product.description}</p>}
                  {tagGroups.length > 0 && (
                    <dl className="pdp__spec" style={{ marginTop: product.description ? '1rem' : 0 }}>
                      {tagGroups.map(([type, tags]) => (
                        <div key={type}>
                          <dt className="eyebrow">{type}</dt>
                          <dd className="t-sm" style={{ margin: 0 }}>
                            {/* Each tag opens every piece carrying it — "Wedding" is a reason to browse. */}
                            {tags.map((t, i) => (
                              <span key={t.id}>
                                {i > 0 && ' · '}
                                <Link to={`/shop/all?tag=${encodeURIComponent(t.id)}`} className="link-quiet">{t.name}</Link>
                              </span>
                            ))}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  )}
                </Accordion>
                {spec.length > 0 && (
                  <Accordion title="Fabric & craft">
                    <dl className="pdp__spec">
                      {spec.map(([k, v]) => (
                        <div key={k}><dt className="eyebrow">{k}</dt><dd className="t-sm" style={{ margin: 0 }}>{v}</dd></div>
                      ))}
                    </dl>
                  </Accordion>
                )}
                {product.care.length > 0 && (
                  <Accordion title="Care">
                    <ul className="stack-xs">
                      {product.care.map((c) => <li key={c} className="t-sm" style={{ paddingLeft: '1rem', position: 'relative' }}>
                        <span aria-hidden="true" style={{ position: 'absolute', left: 0 }}>—</span>{c}
                      </li>)}
                    </ul>
                  </Accordion>
                )}
                <Accordion title="Shipping & exchanges">
                  <p className="t-sm">Dispatched from Jodhpur. {ship ? ship.long : API_ENABLED ? 'Delivery is priced at checkout from your address, before you place the order.' : 'Complimentary worldwide shipping above ₹25,000, otherwise ₹1,200 flat. Duties are calculated and settled at checkout, so nothing is owed on arrival.'} {exchangePolicyLine(shopSettings)}</p>
                </Accordion>
              </div>
            </div>
          </div>
        </div>
      </section>

      {chartOpen && chart.length > 0 && <SizeGuideDrawer title={categoryLabel ? `${categoryLabel} sizes` : 'Sizes'} rows={chart} onClose={() => setChartOpen(false)} />}

      {api && <Reviews product={product} reviews={reviews.data} error={reviews.error} onRetry={reviews.reload} />}

      {related.data && related.data.length > 0 && (
        <section className="section-lg scheme-alabaster">
          <div className="container">
            <SectionHead eyebrow="Completes the look" title="You may also like"
                         link={product.category ? `/shop/${product.category}` : '/shop/all'} linkLabel="More like this" />
            <ProductGrid products={related.data} columns={4} />
          </div>
        </section>
      )}
    </>
  );
}

function WishButton({ wished, onClick }: { wished: boolean; onClick: () => void }) {
  return (
    <button className="icon-btn icon-btn-outlined" onClick={onClick}
            aria-pressed={wished} aria-label={wished ? 'Remove from wishlist' : 'Save to wishlist'}
            style={{ width: '3.1rem', height: '3.1rem', flex: 'none', color: wished ? 'var(--color-accent)' : undefined }}>
      <IconHeart fill={wished ? 'currentColor' : 'none'} />
    </button>
  );
}

/* Tags are grouped by what they describe — "Occasion: Wedding · Reception" —
   rather than listed as loose chips, which read as unexplained jargon. */
const TAG_TYPES: Record<string, string> = { occasion: 'Occasion', fabric: 'Fabric', colour: 'Colour', style: 'Style', other: 'Details' };
function groupTags(product: Product): [string, ProductTag[]][] {
  const groups = new Map<string, ProductTag[]>();
  for (const t of product.tags ?? []) {
    const label = TAG_TYPES[t.type] ?? 'Details';
    groups.set(label, [...(groups.get(label) ?? []), t]);
  }
  return [...groups];
}

function Accordion({ title, children, defaultOpen }: { title: string; children: React.ReactNode; defaultOpen?: boolean }) {
  return (
    <details open={defaultOpen} className="accordion">
      <summary className="cluster" style={{ justifyContent: 'space-between', paddingBlock: '1.15rem' }}>
        <span className="eyebrow" style={{ color: 'var(--color-ink)' }}>{title}</span>
        <IconDown size={16} className="accordion__chev" />
      </summary>
      <div style={{ paddingBottom: '1.35rem' }}>{children}</div>
    </details>
  );
}
