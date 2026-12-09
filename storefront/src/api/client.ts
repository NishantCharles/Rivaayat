import { API_URL } from '@/lib/config';
import { useAuth } from '@/store/auth';

/* The one place the storefront talks to the API.

   Every response arrives in the envelope `{ success, statusCode, data }` and
   every failure as `{ success: false, statusCode, message }`, where `message`
   is a string or — for a validation failure — an array of strings. Callers get
   the unwrapped `data`, or an ApiError whose `messages` are always an array. */

export class ApiError extends Error {
  readonly status: number;
  readonly messages: string[];

  constructor(status: number, messages: string[]) {
    super(messages[0] ?? 'Something went wrong. Please try again.');
    this.name = 'ApiError';
    this.status = status;
    this.messages = messages;
  }
}

export const isApiError = (e: unknown): e is ApiError => e instanceof ApiError;

/** First line of an error, for inline form feedback. */
export const errorText = (e: unknown) =>
  isApiError(e) ? e.messages.join(' ') : 'Something went wrong. Please try again.';

type Query = Record<string, string | number | boolean | null | undefined>;

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  query?: Query;
  /** Attach the session's access token when there is one. Off for public catalogue reads. */
  auth?: boolean;
  signal?: AbortSignal;
  /** bypass the browser's HTTP cache entirely — for reads whose whole point is being current */
  noStore?: boolean;
  /** extra request headers — the guest cart's X-Cart-Token */
  headers?: Record<string, string>;
}

const OFFLINE = 'We could not reach the atelier. Check your connection and try again.';

function buildUrl(path: string, query?: Query) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(query ?? {})) {
    if (v !== undefined && v !== null && v !== '') qs.set(k, String(v));
  }
  const s = qs.toString();
  return `${API_URL}${path}${s ? `?${s}` : ''}`;
}

async function send(path: string, opts: RequestOptions, token?: string | null) {
  const headers: Record<string, string> = { Accept: 'application/json', ...opts.headers };
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  let res: Response;
  try {
    res = await fetch(buildUrl(path, opts.query), {
      method: opts.method ?? 'GET',
      headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
      signal: opts.signal,
      cache: opts.noStore ? 'no-store' : undefined,
    });
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e;
    throw new ApiError(0, [OFFLINE]);
  }

  let json: { success?: boolean; data?: unknown; message?: unknown } | null = null;
  try { json = await res.json(); } catch { /* empty or non-JSON body — handled by status below */ }
  return { res, json };
}

function messagesOf(json: { message?: unknown } | null, status: number): string[] {
  const m = json?.message;
  if (Array.isArray(m) && m.length) return m.map(String);
  if (typeof m === 'string' && m) return [m];
  return [status >= 500 ? 'Something went wrong on our side. Please try again.' : 'That did not work. Please try again.'];
}

/* Single-flight refresh. Refresh tokens are single-use — the API revokes the
   old one as it issues the next — so two requests expiring at once must share
   one refresh, or the second presents an already-revoked token and signs the
   customer out for no reason.

   Resolves to the new access token, to null when the session is genuinely over
   (refresh rejected), and rejects on a network failure. The distinction
   matters: a dropped connection must not sign anyone out. */
let refreshing: Promise<string | null> | null = null;

function refreshAccessToken(): Promise<string | null> {
  refreshing ??= (async () => {
    const { refreshToken } = useAuth.getState();
    if (!refreshToken) return null;
    const { res, json } = await send('/auth/refresh', { method: 'POST', body: { refreshToken } });
    /* A server error or the refresh throttle is not a rejected session: treat
       it like a dropped connection (reject, keep the session), or an app-pool
       restart signs every customer out and empties their bag. */
    if (res.status >= 500 || res.status === 429) {
      throw new ApiError(res.status, messagesOf(json, res.status));
    }
    if (!res.ok) return null;
    const data = json?.data as { accessToken: string; refreshToken: string } | undefined;
    if (!data?.accessToken) return null;
    useAuth.getState().setTokens(data.accessToken, data.refreshToken);
    return data.accessToken;
  })().finally(() => { refreshing = null; });
  return refreshing;
}

export async function api<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  const token = opts.auth === false ? null : useAuth.getState().accessToken;
  let { res, json } = await send(path, opts, token);

  /* A 401 with a token attached means the 15-minute access token lapsed. One
     refresh, one retry; a second 401 is real. */
  if (res.status === 401 && token) {
    const next = await refreshAccessToken();
    if (!next) {
      useAuth.getState().clear();
      throw new ApiError(401, ['Your session has ended. Please sign in again.']);
    }
    ({ res, json } = await send(path, opts, next));
  }

  if (!res.ok || json?.success === false) throw new ApiError(res.status, messagesOf(json, res.status));
  return json?.data as T;
}

/* An authenticated HTML document (the customer's invoice), as a Blob.

   A plain link cannot carry the Bearer token, so the document is fetched here
   and shown from a blob: URL. Same refresh-once rule as api(). */
export async function fetchDocument(path: string): Promise<Blob> {
  const get = (token: string | null) =>
    fetch(buildUrl(path), { headers: token ? { Authorization: `Bearer ${token}` } : {}, cache: 'no-store' })
      .catch(() => { throw new ApiError(0, [OFFLINE]); });

  const token = useAuth.getState().accessToken;
  let res = await get(token);
  if (res.status === 401 && token) {
    const next = await refreshAccessToken();
    if (!next) {
      useAuth.getState().clear();
      throw new ApiError(401, ['Your session has ended. Please sign in again.']);
    }
    res = await get(next);
  }
  if (!res.ok) {
    let json: { message?: unknown } | null = null;
    try { json = await res.json(); } catch { /* not JSON */ }
    throw new ApiError(res.status, messagesOf(json, res.status));
  }
  return res.blob();
}
