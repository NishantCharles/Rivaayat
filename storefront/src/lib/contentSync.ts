import { API_ENABLED } from './config';
import { invalidateQueries } from './useQuery';
import { api, isApiError } from '@/api/client';

/* Live refresh: an edit saved in the admin panel reaches an open shop window
   within seconds, without a reload.

   The API keeps a version token that moves on every successful admin/staff
   write (GET /content-version — in memory, no database). This module reads it
   whenever the tab comes back into view or the connection returns — the
   moment someone switches over from the admin tab — and every POLL_MS while
   the tab is visible. When it has moved, every catalogue read on screen is
   refetched in the background; the old content stays up until the new lands.

   Left alone on purpose:
     · the customer's own records (profile, addresses, measurement profiles,
       `me:` keys). Nothing an admin does changes them, and refetching under
       someone typing into a form could reset it. The exceptions: the wishlist,
       and the customer's orders, their tracking and exchange decisions — an
       admin moving an order to "Confirmed" or deciding an exchange is exactly
       what this token announces, and those reads feed no form field (the
       exchange form keeps its own state), so a refetch resets nothing.
     · a hidden tab: it polls nothing, and catches up the instant it is shown.
   Preview mode never starts it — that build makes no network calls at all. */

const POLL_MS = 10_000;
const ADMIN_MOVED = ['me:wishlist', 'me:orders', 'me:order:', 'me:tracking:', 'me:exchanges:'];
const isOwnRecord = (key: string) => key.startsWith('me:') && !ADMIN_MOVED.some((p) => key.startsWith(p));

let seen: string | null = null;
let checking = false;
let stopped = false;
let timer: ReturnType<typeof setInterval> | undefined;

async function check() {
  if (stopped || checking || document.visibilityState === 'hidden') return;
  checking = true;
  try {
    const { version } = await api<{ version: string }>('/content-version', { auth: false, noStore: true });
    if (seen !== null && version !== seen) invalidateQueries((key) => !isOwnRecord(key));
    seen = version;
  } catch (e) {
    /* An API older than this feature answers 404: stop asking every ten
       seconds and fall back to the read cache's own expiry. Anything else
       (offline, a cold start) is transient — try again next time. */
    if (isApiError(e) && e.status === 404) stop();
  } finally {
    checking = false;
  }
}

function stop() {
  stopped = true;
  if (timer) clearInterval(timer);
}

if (API_ENABLED && typeof window !== 'undefined') {
  void check();
  timer = setInterval(() => void check(), POLL_MS);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') void check(); });
  window.addEventListener('focus', () => void check());
  window.addEventListener('online', () => void check());
}
