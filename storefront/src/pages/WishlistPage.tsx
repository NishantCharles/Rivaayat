import { Link } from 'react-router-dom';
import type { Product } from '@/data/types';
import { useCart } from '@/store/cart';
import { useAuth } from '@/store/auth';
import { products as MOCK } from '@/data/products';
import { ProductGrid } from '@/components/product/ProductGrid';
import { ButtonLink } from '@/components/primitives/Button';
import { LoadError, ProductGridSkeleton } from '@/components/primitives/States';
import { API_ENABLED } from '@/lib/config';
import { isApiId } from '@/lib/session';
import { useQuery } from '@/lib/useQuery';
import { listWishlist } from '@/api/account';
import { getProductById } from '@/api/catalogue';

/* The saved pieces. A signed-in customer's list is the account's (FR-2.6), so
   it follows them between devices; a guest's lives in this browser until they
   sign in, when the two are merged (lib/session.ts). Either way the local ids
   decide what shows, so un-saving a piece here removes it at once. */
export function WishlistPage() {
  const ids = useCart((s) => s.wishlist);
  const signedIn = useAuth((s) => !!s.user);

  const account = useQuery(API_ENABLED && signedIn ? 'me:wishlist' : null, listWishlist);
  const guestIds = ids.filter(isApiId);
  const guest = useQuery(
    API_ENABLED && !signedIn && guestIds.length ? `wishlist:guest:${[...guestIds].sort().join(',')}` : null,
    async () => (await Promise.all(guestIds.map((id) => getProductById(id)))).filter((p): p is Product => !!p),
  );

  let saved: Product[] = [];
  let state: { loading: boolean; error: unknown; reload: () => void } | null = null;
  if (!API_ENABLED) saved = MOCK.filter((p) => ids.includes(p.id));
  else if (signedIn) {
    saved = (account.data ?? []).flatMap((s) => (s.product && ids.includes(s.productId) ? [s.product] : []));
    state = account;
  } else if (guestIds.length) {
    saved = (guest.data ?? []).filter((p) => ids.includes(p.id));
    state = guest;
  }

  return (
    <section className="container section-lg">
      <header style={{ textAlign: 'center', marginBottom: 'var(--section-y)' }}>
        <p className="eyebrow">Saved</p>
        <h1 className="t-display" style={{ marginTop: '0.75rem' }}>Your wishlist</h1>
        {API_ENABLED && !signedIn && (
          <p className="t-sm" style={{ marginTop: '1rem', color: 'var(--color-ink-muted)' }}>
            Saved on this device. <Link className="link" to="/account/login?next=%2Fwishlist">Sign in</Link> to keep them on your account.
          </p>
        )}
      </header>
      {state?.loading ? <ProductGridSkeleton count={4} columns={4} />
        : state?.error ? <LoadError error={state.error} onRetry={state.reload} title="Your wishlist did not load" />
        : saved.length === 0 ? (
          <div className="stack-md" style={{ textAlign: 'center', paddingBlock: '3rem' }}>
            <p className="t-lead">Nothing saved yet.</p>
            <div><ButtonLink to="/shop/all" variant="secondary">Browse the collection</ButtonLink></div>
          </div>
        ) : <ProductGrid products={saved} columns={4} />}
    </section>
  );
}
