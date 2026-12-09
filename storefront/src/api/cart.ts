import { api } from './client';
import type { ApiAddedItem, ApiCart } from './types';

/* The server cart (FR-1.2). A signed-in customer's cart is found from their
   token; a guest's from the X-Cart-Token the API minted on their first add.

   ⚠️ The JWT always wins on the server: a stale guest token sent alongside a
   session is ignored, so sending both is safe. lib/bag.ts still drops the
   guest token at sign-in, once the API has merged that cart into the account. */

const tokenHeader = (token: string | null): Record<string, string> | undefined =>
  token ? { 'X-Cart-Token': token } : undefined;

/* Never the browser HTTP cache: a bag shown from cache after another tab
   changed it is the bug this whole round trip exists to avoid. */
export const getCart = (token: string | null) =>
  api<ApiCart>('/cart', { headers: tokenHeader(token), noStore: true });

export interface AddItemInput {
  productId: string;
  variantId?: string;
  measurementProfileId?: string;
  /** made-to-measure values typed in, cm keyed by measurement name */
  measurements?: Record<string, number>;
  quantity: number;
}

export const addCartItem = (token: string | null, body: AddItemInput) =>
  api<ApiAddedItem>('/cart/items', { method: 'POST', body, headers: tokenHeader(token) });

export const updateCartItem = (token: string | null, id: string, quantity: number) =>
  api(`/cart/items/${id}`, { method: 'PATCH', body: { quantity }, headers: tokenHeader(token) });

export const removeCartItem = (token: string | null, id: string) =>
  api(`/cart/items/${id}`, { method: 'DELETE', headers: tokenHeader(token) });
