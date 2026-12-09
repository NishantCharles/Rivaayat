import { useAuth, AUTH_STORAGE_KEY } from '@/store/auth';
import { useCart } from '@/store/cart';
import { API_ENABLED } from './config';
import { clearQueries, invalidateQueries } from './useQuery';
import { addToWishlist, listWishlist } from '@/api/account';
import { bagSignedIn, bagSignedOut, initBag, refreshBag } from './bag';

/* What happens around a sign-in, kept out of the components. Imported once,
   for its side effects, from main.tsx. */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isApiId = (id: string) => UUID.test(id);

/* Signing in merges, never replaces: pieces saved while signed out are added
   to the account, and the account's saves come down to this browser. Losing a
   guest's saves at the moment they sign in is the thing to avoid. Failures are
   swallowed — a wishlist problem must never stand between a customer and
   their account. */
export async function syncWishlist() {
  if (!API_ENABLED || !useAuth.getState().user) return;
  try {
    const server = await listWishlist();
    const onServer = new Set(server.map((s) => s.productId));
    const local = useCart.getState().wishlist.filter(isApiId);
    await Promise.allSettled(local.filter((id) => !onServer.has(id)).map((id) => addToWishlist(id)));
    /* Only pieces still on sale count toward the header badge. */
    const live = server.filter((s) => s.product).map((s) => s.productId);
    useCart.getState().setWishlist([...new Set([...live, ...local])]);
    invalidateQueries('me:wishlist');
  } catch {
    /* Keep the local list as it is. */
  }
}

if (API_ENABLED && typeof window !== 'undefined') {
  /* Ids from the designed catalogue ("p-001") mean nothing to the API; left in
     place they would inflate the badge and fail every sync. */
  const { wishlist, setWishlist } = useCart.getState();
  if (wishlist.some((id) => !isApiId(id))) setWishlist(wishlist.filter(isApiId));

  useAuth.subscribe((state, prev) => {
    if (!prev.user && state.user) {
      void syncWishlist();
      bagSignedIn();
    }
    if (prev.user && !state.user) {
      /* Signed out, or the session ended. Nothing of the last customer stays
         on screen: their account reads, the saves that came with them, and
         their bag (which stays safe on their account). */
      clearQueries('me:');
      useCart.getState().setWishlist([]);
      bagSignedOut();
    }
  });

  /* Another tab rotated the tokens or signed out. Without re-reading, this tab
     would present a refresh token that has already been revoked and sign the
     customer out of both. */
  window.addEventListener('storage', (e) => {
    if (e.key === AUTH_STORAGE_KEY) void useAuth.persist.rehydrate();
    /* Another tab changed the bag (or its guest token): take its copy, which
       that tab has just read from the server. Re-reading the server here as
       well would write storage again and bounce events between the tabs. */
    if (e.key === 'rivaayat-cart') void useCart.persist.rehydrate();
  });

  /* Coming back to the tab re-reads the bag: prices move and pieces sell out
     while it sits in the background. */
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void refreshBag();
  });

  if (useAuth.getState().user) void syncWishlist();
  void initBag();
}
