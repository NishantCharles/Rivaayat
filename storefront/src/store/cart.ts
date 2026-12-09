import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { CartLine } from '@/data/types';

interface CartState {
  lines: CartLine[];
  open: boolean;
  wishlist: string[];
  /** API mode: the guest cart's X-Cart-Token. Null for a signed-in customer and before the first add. */
  cartToken: string | null;
  /** API mode: the last bag change the server refused, shown in the drawer */
  error: string;
  add: (line: Omit<CartLine, 'key'>) => void;
  remove: (key: string) => void;
  setQty: (key: string, qty: number) => void;
  clear: () => void;
  setOpen: (open: boolean) => void;
  toggleWish: (id: string) => void;
  setWishlist: (ids: string[]) => void;
  setLines: (lines: CartLine[]) => void;
  setCartToken: (token: string | null) => void;
  setError: (error: string) => void;
}

/* Made-to-measure lines never merge into a sized line of the same piece. Two
   made-to-measure lines merge only when they carry the same saved profile —
   the same numbers — and a set typed in without saving always stands alone,
   since two such sets are usually two different people. (The API follows the
   same rule for the server cart.) */
const uid = () => (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2));
const lineKey = (l: Pick<CartLine, 'productId' | 'color' | 'size' | 'fit'>) => {
  const key = `${l.productId}|${l.color}|${l.size}`;
  return l.fit ? `${key}|fit:${l.fit.profileId ?? uid()}` : key;
};

/* State only — nothing here talks to the API. In API mode every change goes
   through src/lib/bag.ts, which calls the server and then writes the server's
   answer back with setLines; `add`/`remove`/`setQty` are the preview-mode
   (and optimistic) local operations it builds on. */
export const useCart = create<CartState>()(
  persist(
    (set) => ({
      lines: [],
      open: false,
      wishlist: [],
      cartToken: null,
      error: '',
      add: (line) =>
        set((s) => {
          const key = lineKey(line);
          const found = s.lines.find((l) => l.key === key);
          return {
            open: true,
            lines: found
              ? s.lines.map((l) => (l.key === key ? { ...l, qty: l.qty + line.qty } : l))
              : [...s.lines, { ...line, key }],
          };
        }),
      remove: (key) => set((s) => ({ lines: s.lines.filter((l) => l.key !== key) })),
      setQty: (key, qty) =>
        set((s) => ({
          lines: qty <= 0 ? s.lines.filter((l) => l.key !== key) : s.lines.map((l) => (l.key === key ? { ...l, qty } : l)),
        })),
      clear: () => set({ lines: [] }),
      setOpen: (open) => set({ open }),
      toggleWish: (id) =>
        set((s) => ({ wishlist: s.wishlist.includes(id) ? s.wishlist.filter((w) => w !== id) : [...s.wishlist, id] })),
      setWishlist: (ids) => set({ wishlist: ids }),
      setLines: (lines) => set({ lines }),
      setCartToken: (cartToken) => set({ cartToken }),
      setError: (error) => set({ error }),
    }),
    {
      name: 'rivaayat-cart',
      /* The guest token is persisted with the lines: losing it on a reload
         would orphan the guest's server cart. Pending (unconfirmed) lines are
         not — a reload mid-request re-reads the server instead. */
      partialize: (s) => ({ lines: s.lines.filter((l) => !l.pending), wishlist: s.wishlist, cartToken: s.cartToken }),
    },
  ),
);

export const cartCount = (lines: CartLine[]) => lines.reduce((n, l) => n + l.qty, 0);
export const cartTotal = (lines: CartLine[]) => lines.reduce((n, l) => n + l.qty * l.price, 0);
