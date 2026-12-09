/**
 * Origin to prefix uploaded-file paths with.
 *
 * Uploaded files live on the API host. With Vite's dev proxy on, a relative
 * "/uploads/..." path is forwarded there, so no origin is needed. With the proxy
 * off (VITE_USE_PROXY=false) a relative path would hit the dev server and 404,
 * so the API origin has to be kept. In production the origin is used too, which
 * also upgrades the http:// URLs stored in the DB to https://.
 */
const UPLOAD_ORIGIN: string = (() => {
  const base = import.meta.env.VITE_API_BASE_URL as string | undefined
  if (!base || !/^https?:\/\//i.test(base)) return ''
  const proxied = import.meta.env.DEV && import.meta.env.VITE_USE_PROXY !== 'false'
  return proxied ? '' : new URL(base).origin
})()

/**
 * Normalizes an image URL returned from the API so it resolves in the current
 * mode (dev proxy, dev direct, or production).
 *
 * Every content image — products, categories, banners — comes from the backend.
 * There are deliberately no local `/images/...` fallbacks: an empty string is
 * returned for a missing URL so the caller can render a placeholder instead of
 * shipping photography with the frontend bundle. The only local assets left in
 * `public/images` are the logo (a CSS mask) and the repeating background
 * texture, neither of which the backend serves.
 */
export function normalizeImageUrl(url?: string | null): string {
  if (!url) return ''

  // Backend uploads: strip whatever origin the DB stored and re-attach the one
  // that actually works in the current mode (empty string when proxied).
  if (url.includes('/uploads/')) {
    return UPLOAD_ORIGIN + url.slice(url.indexOf('/uploads/'))
  }


  return url
}
