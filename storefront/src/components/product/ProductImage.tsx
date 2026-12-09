import { useState } from 'react';
import type { ProductShot } from '@/data/productImages';
import { srcSet, fallbackSrc, asset } from '@/lib/image';
import { cx } from '@/lib/utils';

/* One product shot. Photographs come off the pipeline as a responsive WebP
   ladder already cropped to 3:4; placeholders are single SVGs and need none of
   that, so they skip the <picture> wrapper entirely. */
export function ProductImage({ shot, alt, sizes, className, eager }: {
  shot: ProductShot;
  alt: string;
  sizes: string;
  className?: string;
  eager?: boolean;
}) {
  const common = {
    alt,
    className: cx('product-shot', className),
    loading: eager ? ('eager' as const) : ('lazy' as const),
    decoding: 'async' as const,
  };

  if (shot.kind === 'placeholder') return <img src={asset(shot.src)} {...common} />;
  if (shot.kind === 'remote') return <RemoteImage key={shot.src} src={shot.src} fallback={shot.fallback} common={common} />;

  return (
    <picture className={cx('product-shot-wrap', className)}>
      <source type="image/webp" srcSet={srcSet(shot.base, 'product')} sizes={sizes} />
      <img src={fallbackSrc(shot.base)} {...common} className="product-shot" />
    </picture>
  );
}

/* API uploads live on a separate host. If it is down, a broken-image icon in
   the middle of the shop window is worse than the placeholder art, so a failed
   load swaps to the placeholder once (and only once — a failing fallback must
   not loop). */
function RemoteImage({ src, fallback, common }: {
  src: string;
  fallback: string;
  common: { alt: string; className: string; loading: 'eager' | 'lazy'; decoding: 'async' };
}) {
  const [failed, setFailed] = useState(false);
  return <img src={failed ? asset(fallback) : src} {...common} onError={failed ? undefined : () => setFailed(true)} />;
}
