import { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import type { Product } from '@/data/types';
import { ProductGrid } from '@/components/product/ProductGrid';
import { QuickView } from '@/components/product/QuickView';
import { LoadError, ProductGridSkeleton } from '@/components/primitives/States';
import { NotFoundPage } from './NotFoundPage';
import { useQuery } from '@/lib/useQuery';
import { getCollection, instant } from '@/api/catalogue';

/* FR-2.1 — a curated collection: pieces the shop chose to put together, in the
   order it chose. Unlike a category page there is no sort control, because
   the hand-picked order is the point. A collection outside its date window
   reads as not found, as the API intends. */
export function CuratedCollectionPage() {
  const { slug = '' } = useParams();
  const q = useQuery(`collection:${slug}`, () => getCollection(slug), { initial: instant?.collection(slug) });
  const [quick, setQuick] = useState<Product | null>(null);
  /* The cover is the admin's upload; a failed load hides the band rather
     than leaving a broken image over the title. */
  const [coverFailed, setCoverFailed] = useState(false);

  if (!q.loading && !q.error && !q.data) return <NotFoundPage />;
  const c = q.data;

  return (
    <>
      {c?.info.imageUrl && !coverFailed && (
        <div className="media media-wide" style={{ aspectRatio: '16 / 6', minHeight: '12rem' }}>
          <img src={c.info.imageUrl} alt="" onError={() => setCoverFailed(true)} />
        </div>
      )}
      <header className="scheme-alabaster" style={{ paddingBlock: 'clamp(2.5rem, 6vw, 4.5rem)', borderBottom: '1px solid var(--color-line)' }}>
        <div className="container" style={{ textAlign: 'center' }}>
          <nav className="eyebrow" aria-label="Breadcrumb" style={{ marginBottom: '1rem' }}>
            <Link to="/" className="link-quiet">Home</Link> <span aria-hidden="true">/</span>{' '}
            <Link to="/shop/all" className="link-quiet">Shop</Link> <span aria-hidden="true">/</span> {c?.info.name ?? 'Collection'}
          </nav>
          <p className="eyebrow">Collection</p>
          <h1 className="t-display" style={{ marginTop: '0.75rem' }}>{c?.info.name ?? ' '}</h1>
          {c?.info.description && <p className="t-lead measure" style={{ margin: '1rem auto 0' }}>{c.info.description}</p>}
        </div>
      </header>

      <div className="container section">
        {q.loading ? <ProductGridSkeleton count={8} columns={4} />
          : q.error ? <LoadError error={q.error} onRetry={q.reload} title="This collection did not load" />
          : c!.products.length === 0 ? (
            <div className="stack-md" style={{ textAlign: 'center', paddingBlock: '4rem' }}>
              <p className="t-lead">The pieces for this collection are still being finished.</p>
              <div><Link to="/shop/all" className="btn btn-secondary">Browse everything</Link></div>
            </div>
          ) : <ProductGrid products={c!.products} columns={4} onQuickView={setQuick} />}
      </div>

      <QuickView product={quick} onClose={() => setQuick(null)} />
    </>
  );
}
