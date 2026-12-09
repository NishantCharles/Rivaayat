import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { CartLine, Product, Variant } from '@/data/types';
import { SwatchRow } from '@/components/primitives/Swatch';
import { IconRuler } from '@/components/primitives/Icon';

/* Colour and size, for the product page and quick view alike.

   For an API product the two axes are views over real variants: a size is
   offered only in the chosen colour, and it is disabled when that variant has
   no stock. The designed catalogue keeps its own availability flags.

   Mount it keyed by product id (`key={product.id}`) so the initial colour is
   taken from the product that is actually showing. */

export interface BuyOptions {
  color: string;
  setColor: (c: string) => void;
  size: string;
  setSize: (s: string) => void;
  sizes: { value: string; available: boolean }[];
  /** whether this piece is sold in standard sizes at all */
  sized: boolean;
  variant: Variant | undefined;
  price: number;
  canAdd: boolean;
}

/* The colour and size picked for a piece, kept for this tab. "Your
   measurements" is a page of its own; coming back from it remounted the
   product page and the pick was gone, so switching between a standard size
   and made-to-measure meant choosing everything again. */
const pickKey = (productId: string) => `rivaayat-pick:${productId}`;
export function rememberedPick(productId: string): { color: string; size: string } {
  try {
    const p = JSON.parse(sessionStorage.getItem(pickKey(productId)) ?? 'null');
    return { color: typeof p?.color === 'string' ? p.color : '', size: typeof p?.size === 'string' ? p.size : '' };
  } catch {
    return { color: '', size: '' }; // storage blocked or a malformed entry
  }
}

export function useBuyOptions(product: Product): BuyOptions {
  /* Only a pick that can still be bought is restored: a size sold out since
     (or gone from this colour) starts unselected, as it always did. */
  const [initial] = useState(() => {
    const pick = rememberedPick(product.id);
    const color = product.colors.some((c) => c.name === pick.color) ? pick.color : product.colors[0]?.name ?? '';
    const buyable = product.source === 'api'
      ? (product.variants ?? []).some((v) =>
          v.size === pick.size && (!product.colors.length || v.colour === color) && v.stock > 0)
      : product.sizes.values.some((s) => s.value === pick.size && s.available);
    return { color, size: pick.size && buyable ? pick.size : '' };
  });
  const [color, setColorState] = useState(initial.color);
  const [size, setSize] = useState(initial.size);
  useEffect(() => {
    try {
      if (color || size) sessionStorage.setItem(pickKey(product.id), JSON.stringify({ color, size }));
    } catch { /* storage blocked: the pick just is not kept */ }
  }, [product.id, color, size]);
  const api = product.source === 'api';
  const variants = product.variants ?? [];
  const hasColours = product.colors.length > 0;

  const matchesColour = (v: Variant) => !hasColours || v.colour === color;
  const sizes = api
    ? product.sizes.values.map(({ value }) => ({
        value,
        available: variants.some((v) => v.size === value && matchesColour(v) && v.stock > 0),
      }))
    : product.sizes.values;

  const sized = api ? product.allowsStandardSizing !== false && variants.length > 0 : true;
  const needsSize = sizes.length > 0;

  const variant = api
    ? variants.find((v) => matchesColour(v) && (needsSize ? v.size === size : true))
    : undefined;

  const canAdd = api
    ? sized && !!variant && variant.stock > 0 && (!needsSize || !!size)
    : !!size;

  /* A size chosen in one colour may not exist in the next. */
  const setColor = (c: string) => {
    setColorState(c);
    if (api && size && !variants.some((v) => v.colour === c && v.size === size && v.stock > 0)) setSize('');
  };

  return { color, setColor, size, setSize, sizes, sized, variant, price: variant?.price ?? product.price, canAdd };
}

export function VariantOptions({ product, opts, sizeGuide, onSizeGuide, customTo }: {
  product: Product; opts: BuyOptions; sizeGuide?: boolean;
  /** open the size chart in place; without it the link goes to the size guide page */
  onSizeGuide?: () => void;
  /** the made-to-measure page; offered beside the sizes as the other way to buy */
  customTo?: string;
}) {
  const needsSize = opts.sizes.length > 0;
  return (
    <>
      {product.colors.length > 0 && (
        <div className="stack-sm">
          <p className="field-label">Colour · <span style={{ color: 'var(--color-ink)' }}>{opts.color}</span></p>
          <SwatchRow colors={product.colors} selected={opts.color} onSelect={opts.setColor} large />
        </div>
      )}

      {needsSize && (
        <div className="stack-sm">
          <div className="cluster" style={{ justifyContent: 'space-between' }}>
            <p className="field-label" style={{ marginBottom: 0 }}>{product.sizes.label}</p>
            {sizeGuide && (onSizeGuide ? (
              <button type="button" onClick={onSizeGuide} className="eyebrow link-quiet cluster" style={{ gap: '0.4rem', color: 'var(--color-ink)' }}>
                <IconRuler size={15} /> Size guide
              </button>
            ) : (
              <Link to="/size-guide" className="eyebrow link-quiet cluster" style={{ gap: '0.4rem', color: 'var(--color-ink)' }}>
                <IconRuler size={15} /> Size guide
              </Link>
            ))}
          </div>
          <div className="cluster" style={{ gap: '0.5rem' }}>
            {opts.sizes.map((s) => (
              <button key={s.value} type="button" className="variant-chip" aria-pressed={opts.size === s.value}
                      disabled={!s.available} onClick={() => opts.setSize(s.value)}>{s.value}</button>
            ))}
            {/* Beside the sizes, shaped like them, so it reads as the other
                way to buy rather than a footnote under the bag button. */}
            {customTo && (
              /* "or" and the chip wrap together on a narrow screen. */
              <span className="cluster" style={{ gap: '0.5rem', flexWrap: 'nowrap' }}>
                <span className="t-meta" aria-hidden="true" style={{ paddingInline: '0.25rem' }}>or</span>
                <Link to={customTo} className="variant-chip variant-chip--custom" aria-label="Order in your measurements">
                  <IconRuler size={15} /> Your measurements
                </Link>
              </span>
            )}
          </div>
          {!opts.size && <p className="field-hint">Select a size to continue.</p>}
          {opts.variant && opts.variant.stock > 0 && opts.variant.stock <= 3 && (
            <p className="field-hint" style={{ color: 'var(--color-accent)' }}>Only {opts.variant.stock} left in this size.</p>
          )}
        </div>
      )}
    </>
  );
}

/** The bag line for a sized purchase. */
export function sizedLine(product: Product, opts: BuyOptions, qty: number): Omit<CartLine, 'key'> {
  return {
    productId: product.id,
    slug: product.slug,
    title: product.title,
    image: product.photoUrls?.[0] ?? product.images[0],
    price: opts.price,
    color: opts.color,
    size: opts.size,
    qty,
    variantId: opts.variant?.id,
  };
}

export const addLabel = (product: Product, opts: BuyOptions) =>
  !product.inStock ? 'Sold out'
  : opts.canAdd ? 'Add to bag'
  : opts.sizes.length > 0 && !opts.size ? 'Select a size'
  : 'Unavailable in this colour';
