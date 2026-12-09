import { API_ENABLED } from './config';
import { useCart } from '@/store/cart';
import { useAuth } from '@/store/auth';
import { addCartItem, getCart, removeCartItem, updateCartItem } from '@/api/cart';
import { cartLineFromApi } from '@/api/mappers';
import { errorText, isApiError } from '@/api/client';
import type { CartLine } from '@/data/types';

/* Every change to the bag goes through here (M2 persistent cart).

   Preview mode: the bag is the local zustand store, exactly as before.

   API mode: the SERVER cart is the source of truth — a signed-in customer's
   bag follows them across devices, and abandoned-cart reminders and checkout
   both read it. The store holds a mirror for instant rendering:
   1. the change is applied on screen at once (optimistic),
   2. the API is called,
   3. the server's cart is read back and replaces the mirror.
   A refusal (sold out, archived, too many) is shown in the drawer and the
   mirror is re-read, so the screen never keeps a line the server does not have.

   Line keys are server cart-item ids in API mode. */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/* Bumped by every read and write. A read that finishes after a newer change
   started is stale and is dropped, so a slow GET cannot put back a line the
   customer has just removed. */
let generation = 0;

const store = () => useCart.getState();
const signedIn = () => !!useAuth.getState().user;
/** The guest token, never sent for a signed-in customer — the JWT names their cart. */
const tokenFor = () => (signedIn() ? null : store().cartToken);
const pendingLines = () => store().lines.filter((l) => l.pending);

/** Re-reads the server cart into the bag. Never throws. */
export async function refreshBag(): Promise<void> {
  if (!API_ENABLED) return;
  const gen = ++generation;
  const token = tokenFor();

  // A guest who has never added anything has no server cart to read.
  if (!signedIn() && !token) {
    store().setLines(pendingLines());
    return;
  }

  try {
    const cart = await getCart(token);
    if (gen !== generation) return;
    // The guest cart is gone (checked out, expired or merged at sign-in).
    if (!signedIn() && !cart.id) store().setCartToken(null);
    const current = store().lines;
    const prev = new Map(current.map((l) => [l.key, l]));
    /* Lines keep the order they have on screen and new ones go to the end. The
       API's order follows random UUID keys, so taking it as-is would shuffle
       the bag every time something is added. */
    const position = new Map(current.map((l, i) => [l.key, i]));
    const at = (key: string) => position.get(key) ?? Number.MAX_SAFE_INTEGER;
    const server = cart.items
      .map((i) => cartLineFromApi(i, prev.get(i.id)))
      .sort((a, b) => at(a.key) - at(b.key));
    store().setLines([...server, ...pendingLines()]);
  } catch (e) {
    if (gen !== generation) return;
    /* A token the API no longer recognises (malformed, or its cart deleted)
       must not wedge the bag; a network failure keeps what is on screen. */
    if (isApiError(e) && !signedIn() && (e.status === 400 || e.status === 404)) {
      store().setCartToken(null);
      store().setLines(pendingLines());
    }
  }
}

/** Adds a line and opens the drawer (unless `quiet`). Never throws; a refusal shows in the drawer. */
/** Serialises a guest's adds (see addToBag). */
let guestAdds: Promise<void> = Promise.resolve();

export async function addToBag(line: Omit<CartLine, 'key'>, { quiet = false } = {}): Promise<boolean> {
  if (!API_ENABLED) {
    store().add(line);
    return true;
  }
  store().setError('');
  if (!UUID.test(line.productId)) {
    store().setError('This piece is no longer available.');
    if (!quiet) store().setOpen(true);
    return false;
  }

  generation++;
  const tempKey = `pending:${Date.now()}:${Math.random().toString(36).slice(2)}`;
  store().setLines([...store().lines, { ...line, key: tempKey, pending: true }]);
  if (!quiet) store().setOpen(true);

  const member = signedIn();
  /* A saved profile is a member's row; a guest (or someone whose session just
     ended) sends the numbers themselves, which the API stores on the line. */
  const useProfile = member && !!line.fit?.profileId;
  let ok = true;
  try {
    /* The token is read when the request is SENT, not when it is queued. */
    const request = () => addCartItem(member ? null : store().cartToken, {
      productId: line.productId,
      variantId: line.variantId,
      measurementProfileId: useProfile ? line.fit!.profileId : undefined,
      measurements: line.fit && !useProfile ? line.fit.values : undefined,
      quantity: line.qty,
    });
    /* ⚠️ A guest's adds go one at a time. Two quick adds by a guest with no
       cart token yet each minted their own server cart; the later token won
       and the other piece vanished from the bag. Queued, the second add
       carries the token the first one minted. */
    let res: Awaited<ReturnType<typeof request>>;
    if (member) {
      res = await request();
    } else {
      const run = guestAdds.then(request, request);
      guestAdds = run.then(() => undefined, () => undefined);
      res = await run;
    }
    if (!member && res.cartToken) store().setCartToken(res.cartToken);
    /* Keep what the server does not store (the colour picked for a
       made-to-measure piece, the profile's name) by re-keying the on-screen
       line to the server's id before the refresh maps over it. When the server
       MERGED the add into a line already in the bag, that line has the id —
       drop the placeholder instead of keying two lines alike. */
    const merged = store().lines.some((l) => l.key === res.id && l.key !== tempKey);
    store().setLines(merged
      ? store().lines.filter((l) => l.key !== tempKey)
      : store().lines.map((l) => (l.key === tempKey ? { ...l, key: res.id, pending: false } : l)));
  } catch (e) {
    ok = false;
    store().setLines(store().lines.filter((l) => l.key !== tempKey));
    store().setError(errorText(e));
    if (!quiet) store().setOpen(true);
  }
  await refreshBag();
  return ok;
}

export async function setBagQty(key: string, qty: number): Promise<void> {
  if (!API_ENABLED) {
    store().setQty(key, qty);
    return;
  }
  if (qty <= 0) return removeFromBag(key);
  const line = store().lines.find((l) => l.key === key);
  if (!line || line.pending || qty === line.qty) return;

  store().setError('');
  generation++;
  store().setQty(key, qty);
  try {
    await updateCartItem(tokenFor(), key, qty);
  } catch (e) {
    store().setError(errorText(e));
  }
  await refreshBag();
}

export async function removeFromBag(key: string): Promise<void> {
  if (!API_ENABLED) {
    store().remove(key);
    return;
  }
  const line = store().lines.find((l) => l.key === key);
  if (!line || line.pending) return;

  store().setError('');
  generation++;
  store().remove(key);
  try {
    await removeCartItem(tokenFor(), key);
  } catch (e) {
    // Already gone is the outcome that was asked for.
    if (!(isApiError(e) && e.status === 404)) store().setError(errorText(e));
  }
  await refreshBag();
}

/** After an order is placed the API has emptied that cart; mirror it at once. */
export function bagCheckedOut() {
  generation++;
  store().setLines([]);
  store().setError('');
  if (!signedIn()) store().setCartToken(null);
}

/* Session changes (wired in lib/session.ts):
   - signed in: the API merged the guest cart into the account during login
     (api/account.ts sends the token), so the token is spent — read the
     account's cart;
   - signed out / session ended: nothing of the last customer's bag stays in
     this browser. Their bag is safe on their account. */
export function bagSignedIn() {
  store().setCartToken(null);
  void refreshBag();
}

export function bagSignedOut() {
  generation++;
  store().setLines([]);
  store().setCartToken(null);
  store().setError('');
}

/* Once per page load in API mode. A bag saved in this browser before the server
   cart existed (keys that are not server ids) is pushed up once, so nobody
   loses what they had chosen; then the server cart is read. */
export async function initBag(): Promise<void> {
  if (!API_ENABLED) return;
  const legacy = store().lines.filter((l) => !l.pending && !UUID.test(l.key));
  if (legacy.length) {
    store().setLines(store().lines.filter((l) => UUID.test(l.key)));
    for (const { key: _key, ...line } of legacy) {
      if (UUID.test(line.productId)) await addToBag(line, { quiet: true });
    }
  }
  await refreshBag();
}
