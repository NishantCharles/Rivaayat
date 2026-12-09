/* Which catalogue the storefront runs on.

   API mode — VITE_API_URL is set (or this is `npm run dev`, which defaults to
   the local backend). Products, accounts, addresses, reviews, wishlist and
   measurement profiles all come from the Rivaayat API.

   Preview mode — a production build with no VITE_API_URL. The site runs on the
   typed mock catalogue in src/data, exactly as the design build always has.
   This is what keeps the GitHub Pages deploy working: Pages is HTTPS and
   static, so it could not call an http API even if one were reachable, and an
   empty shop window is a worse demo than the designed one. Account features
   say plainly that they need the live store rather than failing.

   Decided at build time, never by probing the network: a storefront that
   silently swapped to mock data whenever the API blinked would show customers
   products that do not exist. */
const configured = import.meta.env.VITE_API_URL?.trim();

export const API_URL = (configured || (import.meta.env.DEV ? 'http://localhost:3000/api/v1' : '')).replace(/\/+$/, '');

export const API_ENABLED = API_URL !== '';
