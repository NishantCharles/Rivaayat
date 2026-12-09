import { QueryClient } from '@tanstack/react-query'

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,

      /**
       * 30s. The old default was 0, which made every remount fire a fresh
       * request — walking Home -> Shop -> a product -> back re-fetched the
       * category tree and the product list each time, even though nothing had
       * changed. Cached data still rendered instantly (React Query serves the
       * cache while refetching), so this was invisible latency rather than a
       * visible spinner, but it was a request per navigation on a connection
       * that has to reach the live host.
       *
       * Deliberately short: an admin editing a product must see their own
       * change reflected on the list. Mutations call `invalidateQueries`, which
       * overrides staleTime outright, so a write is never stale-served.
       *
       * Pages that genuinely must not serve stale data set `staleTime: 0`
       * themselves — Checkout (prices and stock) and Audit Logs (an append-only
       * feed) both do. Do not remove those overrides.
       */
      staleTime: 1000 * 30,

      /**
       * The cache outlives the 5-minute default so going back to a page visited
       * a while ago still paints from cache instead of an empty spinner.
       */
      gcTime: 1000 * 60 * 30,

      refetchOnWindowFocus: false,

      /**
       * ⚠️ Leave `refetchOnMount` at its default (`true`). It means "refetch on
       * mount *if stale*", so `staleTime` above is already what makes
       * back-navigation instant. Setting it to `false` refetches on mount
       * **never** — which silently cancels the `staleTime: 0` on Checkout and
       * Audit Logs and serves those pages from a stale cache.
       */
    },
  },
})
