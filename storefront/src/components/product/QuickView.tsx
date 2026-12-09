import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import type { Product } from '@/data/types';
import { Price } from '@/components/primitives/Price';
import { Rating } from '@/components/primitives/Rating';
import { Button } from '@/components/primitives/Button';
import { IconClose } from '@/components/primitives/Icon';
import { ProductImage } from './ProductImage';
import { VariantOptions, useBuyOptions, sizedLine, addLabel } from './VariantOptions';
import { shotsFor } from '@/data/productImages';
import { addToBag } from '@/lib/bag';
import { useBodyLock } from '@/lib/useBodyLock';
import { useQuery } from '@/lib/useQuery';
import { getProduct } from '@/api/catalogue';
import { leadTimeCopy } from '@/lib/utils';

export function QuickView({ product, onClose }: { product: Product | null; onClose: () => void }) {
  useBodyLock(!!product);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  /* A listing payload has no variants, so sizes cannot be offered from it.
     Same cache key as the product page, so opening the page next is instant. */
  const needsDetail = !!product && product.source === 'api' && !product.variants;
  const detail = useQuery(needsDetail ? `product:${product.slug}` : null, () => getProduct(product!.slug));

  if (!product) return null;
  const full = needsDetail ? detail.data ?? null : product;

  return (
    <>
      <div className="backdrop" onClick={onClose} />
      <div className="drawer" role="dialog" aria-modal="true" aria-label={`${product.title} quick view`}>
        <div className="drawer__head">
          <p className="eyebrow">Quick view</p>
          <button className="icon-btn" onClick={onClose} aria-label="Close quick view"><IconClose /></button>
        </div>
        {full ? (
          <QuickViewBody key={full.id} product={full} onClose={onClose} />
        ) : (
          <div className="drawer__body stack-md">
            <div className="media media-product">
              <ProductImage shot={shotsFor(product)[0]} alt={product.title} sizes="25rem" eager />
            </div>
            <h2 className="t-h3">{product.title}</h2>
            {detail.error ? (
              <div className="stack-sm">
                <p className="t-sm" style={{ color: 'var(--color-danger)' }}>This piece could not be loaded.</p>
                <Button variant="secondary" size="sm" onClick={detail.reload}>Try again</Button>
              </div>
            ) : detail.loading ? (
              <p className="t-meta" aria-live="polite">Loading sizes…</p>
            ) : (
              <p className="t-sm">This piece is no longer available.</p>
            )}
          </div>
        )}
      </div>
    </>
  );
}

function QuickViewBody({ product, onClose }: { product: Product; onClose: () => void }) {
  const opts = useBuyOptions(product);
  const custom = product.allowsCustomStitching !== false;

  return (
    <>
      <div className="drawer__body stack-md">
        <div className="media media-product">
          <ProductImage shot={shotsFor(product)[0]} alt={product.title} sizes="25rem" eager />
        </div>
        <div className="stack-sm">
          <h2 className="t-h3">{product.title}</h2>
          {product.subtitle && <p className="t-sm" style={{ color: 'var(--color-ink-soft)' }}>{product.subtitle}</p>}
          <Price price={opts.price} compareAt={product.compareAt} from={product.priceFrom} />
          {product.reviewCount > 0 && <Rating value={product.rating} count={product.reviewCount} />}
        </div>
        {opts.sized && <VariantOptions product={product} opts={opts} />}
        {product.leadTimeDays !== undefined && <p className="t-meta">{leadTimeCopy(product.leadTimeDays)}</p>}
        {!opts.sized && custom && (
          <p className="t-sm" style={{ color: 'var(--color-ink-soft)' }}>Made to your measurements — there are no standard sizes for this piece.</p>
        )}
      </div>
      <div className="drawer__foot stack-sm">
        {opts.sized ? (
          <Button block disabled={!opts.canAdd || !product.inStock}
                  onClick={() => { void addToBag(sizedLine(product, opts, 1)); onClose(); }}>
            {addLabel(product, opts)}
          </Button>
        ) : custom && (
          <Link to={`/custom/${product.slug}`} onClick={onClose} className="btn btn-primary btn-block">Order in your measurements</Link>
        )}
        <Link to={`/product/${product.slug}`} onClick={onClose}
              className="eyebrow link-quiet" style={{ display: 'block', textAlign: 'center', color: 'var(--color-ink)' }}>
          View full details
        </Link>
      </div>
    </>
  );
}
