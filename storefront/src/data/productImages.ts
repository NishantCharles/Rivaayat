import { PRODUCT_IMAGES } from './image-manifest';
import { CLAIMED_BASES } from './imageRoles';
import { products } from './products';
import type { Product } from './types';

/* Resolves which photograph belongs to which product.

   Photography is routed to a category by filename prefix (S / K / SK / WC —
   see scripts/optimise-images.mjs) and then dealt out to the products in that
   category, round-robin, **never reusing a file**:

     one photo, three products   → the first product gets it, the other two
                                   keep their generated placeholder
     five photos, three products → each gets a main shot, then the first two
                                   also get a hover shot

   Adding files to media/product/ and re-running `npm run images` is the whole
   update — nothing here needs editing. */

export type ProductShot =
  | { kind: 'photo'; base: string }
  | { kind: 'placeholder'; src: string }
  /** an API upload — a single absolute URL, with art to fall back on if it fails */
  | { kind: 'remote'; src: string; fallback: string };

/** At most two shots per card: the main image and the hover cross-fade. */
const MAX_SHOTS = 2;

const assigned = new Map<string, string[]>();

for (const [category, allShots] of Object.entries(PRODUCT_IMAGES)) {
  /* Skip files claimed for another role — a tile photograph should not also
     turn up on a card two rows away. */
  const pool = allShots.filter((base) => !CLAIMED_BASES.has(base));
  /* Labelled pieces get photographed first. The homepage rails are built from
     the `new` and `bestseller` labels, so a category with fewer photos than
     products would otherwise leave a placeholder in the shop window while the
     real photography sat on a piece nobody lands on. Catalogue order breaks
     ties, so the result is still deterministic. */
  const inCategory = products
    .filter((p) => p.category === category)
    .map((p, i) => ({ p, i, promoted: p.labels.length > 0 ? 0 : 1 }))
    .sort((a, b) => a.promoted - b.promoted || a.i - b.i)
    .map(({ p }) => p);
  if (inCategory.length === 0) continue;

  pool.forEach((base, i) => {
    const product = inCategory[i % inCategory.length];
    const shots = assigned.get(product.id) ?? [];
    if (shots.length < MAX_SHOTS) {
      shots.push(base);
      assigned.set(product.id, shots);
    }
  });
}

/* Colours compared as the API compares variants: case, spacing and dash style
   ignored ("Royal Blue" = "royal-blue"). */
const colourKey = (c: string | null | undefined) => (c ?? '').toLowerCase().replace(/[\s\-–—_]+/g, ' ').trim();

/** The photos to show for a chosen colour: that colour's own first, then the
    untagged ones; other colours' photos are left out. A colour with nothing to
    show falls back to the whole gallery rather than an empty frame. */
function photosForColour(product: Product, colour: string | undefined): string[] {
  const urls = product.photoUrls ?? [];
  const tags = product.photoColours;
  if (!colour || !tags) return urls;
  const want = colourKey(colour);
  const own = urls.filter((u) => tags[u] && colourKey(tags[u]) === want);
  const general = urls.filter((u) => !tags[u]);
  return own.length || general.length ? [...own, ...general] : urls;
}

/** `max` caps API galleries; the card wants two, the product page all of them.
    `colour` (product page) narrows an API gallery to that colour's photos. */
export function shotsFor(product: Product, max = MAX_SHOTS, colour?: string): ProductShot[] {
  if (product.source === 'api') {
    const fallback = product.images[0];
    const urls = photosForColour(product, colour);
    if (urls.length) return urls.slice(0, max).map((src) => ({ kind: 'remote', src, fallback }) as const);
    return [{ kind: 'placeholder', src: fallback }];
  }
  const photos = assigned.get(product.id);
  if (photos?.length) return photos.map((base) => ({ kind: 'photo', base }) as const);
  return product.images.map((src) => ({ kind: 'placeholder', src }) as const);
}

/** True where real photography has landed — useful for a "shot" filter later. */
export const hasPhotography = (product: Product) => assigned.has(product.id);
