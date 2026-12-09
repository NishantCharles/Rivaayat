import { useCallback } from 'react';
import { useCart } from '@/store/cart';
import { useAuth } from '@/store/auth';
import { API_ENABLED } from './config';
import { isApiId } from './session';
import { invalidateQueries } from './useQuery';
import { addToWishlist, removeFromWishlist } from '@/api/account';

/* Saving a piece. The local list flips at once so the heart responds on the
   tap; for a signed-in customer the account follows, and a failed write puts
   the heart back rather than leaving the two disagreeing. Guests keep a local
   list, which is merged into the account when they sign in (lib/session.ts). */
export function useWishlist() {
  const ids = useCart((s) => s.wishlist);

  const toggle = useCallback((productId: string) => {
    const { wishlist, toggleWish } = useCart.getState();
    const adding = !wishlist.includes(productId);
    toggleWish(productId);
    if (!API_ENABLED || !useAuth.getState().user || !isApiId(productId)) return;
    (adding ? addToWishlist(productId) : removeFromWishlist(productId))
      .then(() => invalidateQueries('me:wishlist'))
      .catch(() => {
        const now = useCart.getState().wishlist.includes(productId);
        if (now === adding) useCart.getState().toggleWish(productId);
      });
  }, []);

  return { ids, has: (id: string) => ids.includes(id), toggle };
}
