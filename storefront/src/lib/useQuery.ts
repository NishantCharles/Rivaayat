import { useEffect, useReducer, useRef } from 'react';

/* A deliberately small read cache — enough for a storefront whose pages each
   make a handful of GETs, without taking a data-fetching library.

   Keyed by string: two components asking for the same key share one request
   and one result, and navigating back to a page renders from cache instead of
   flashing a skeleton. StrictMode's double-mounted effects therefore cost no
   second request either. A stale entry (older than `ttl`) is refetched in the
   background while the old data stays on screen.

   Account data is keyed under `me:` so signing out can drop all of it at once
   (clearQueries('me:')) — the next person at a shared computer must not see
   the previous customer's addresses. */

interface Entry {
  data?: unknown;
  error?: unknown;
  promise?: Promise<void>;
  at: number;
  fetcher?: () => Promise<unknown>;
}

const cache = new Map<string, Entry>();
const listeners = new Map<string, Set<() => void>>();

const notify = (key: string) => listeners.get(key)?.forEach((l) => l());

function load(key: string, fetcher: () => Promise<unknown>) {
  const entry = cache.get(key) ?? { at: 0 };
  entry.fetcher = fetcher;
  if (entry.promise) return entry.promise;
  entry.promise = fetcher()
    .then(
      (data) => { entry.data = data; entry.error = undefined; entry.at = Date.now(); },
      (error) => { entry.error = error; },
    )
    .finally(() => { entry.promise = undefined; notify(key); });
  cache.set(key, entry);
  return entry.promise;
}

export interface QueryResult<T> {
  data: T | undefined;
  error: unknown;
  /** nothing to show yet — first load of this key */
  loading: boolean;
  reload: () => void;
}

export interface QueryOptions<T> {
  /** ms before a cached value is refetched in the background */
  ttl?: number;
  /** shown until the first fetch lands — preview mode passes the answer it already has, so its pages paint at once */
  initial?: T;
}

export function useQuery<T>(key: string | null, fetcher: () => Promise<T>, { ttl = 60_000, initial }: QueryOptions<T> = {}): QueryResult<T> {
  const [, rerender] = useReducer((n: number) => n + 1, 0);
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

  useEffect(() => {
    if (!key) return;
    let set = listeners.get(key);
    if (!set) listeners.set(key, (set = new Set()));
    set.add(rerender);

    const entry = cache.get(key);
    const stale = !entry || entry.error !== undefined || Date.now() - entry.at > ttl;
    if (stale && !entry?.promise) {
      void load(key, () => fetcherRef.current());
      rerender();
    }
    return () => { set.delete(rerender); };
  }, [key, ttl]);

  const entry = key ? cache.get(key) : undefined;
  const data = (entry?.data !== undefined ? entry.data : key ? initial : undefined) as T | undefined;
  return {
    data,
    error: data === undefined ? entry?.error : undefined,
    loading: !!key && data === undefined && (!entry || !!entry.promise || entry.error === undefined),
    reload: () => { if (key) void load(key, () => fetcherRef.current()); rerender(); },
  };
}

/** Refetch every mounted query under a prefix (or matching a test); drop the
    unmounted ones. Mounted readers keep showing the old value until the new
    one lands, so a refresh never flashes a skeleton. */
export function invalidateQueries(match: string | ((key: string) => boolean)) {
  const hit = typeof match === 'string' ? (key: string) => key.startsWith(match) : match;
  for (const [key, entry] of cache) {
    if (!hit(key)) continue;
    if (listeners.get(key)?.size && entry.fetcher) void load(key, entry.fetcher);
    else cache.delete(key);
  }
}

/** Forget everything under a prefix. Mounted readers drop their data at once
    and refetch; nothing of the old value survives to be rendered. */
export function clearQueries(prefix: string) {
  for (const [key, entry] of [...cache]) {
    if (!key.startsWith(prefix)) continue;
    cache.delete(key);
    if (listeners.get(key)?.size && entry.fetcher) void load(key, entry.fetcher);
    notify(key);
  }
}

/** Seed or overwrite a cached value — after a mutation that returned the new state. */
export function setQueryData<T>(key: string, update: (prev: T | undefined) => T) {
  const entry = cache.get(key) ?? { at: Date.now() };
  entry.data = update(entry.data as T | undefined);
  entry.error = undefined;
  entry.at = Date.now();
  cache.set(key, entry);
  notify(key);
}
