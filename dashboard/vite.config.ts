import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ command, mode, isPreview }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const apiBase = env.VITE_API_BASE_URL || 'http://localhost:3000/api/v1'
  const isDev = command === 'serve'
  const useProxy = env.VITE_USE_PROXY !== 'false'
  const isAbsolute = /^https?:\/\//i.test(apiBase)

  // VITE_API_BASE_URL picks the backend. When it is absolute and the proxy is
  // on, the dev server forwards to its origin and `src/lib/axios.ts` strips that
  // origin off, so the browser only makes same-origin calls and never runs a
  // CORS check. With VITE_USE_PROXY=false the browser calls the backend
  // directly — DevTools then shows the real URL, but that backend must allow
  // this dev origin in its own CORS config.
  let proxy: Record<string, { target: string; changeOrigin: boolean; secure: boolean }> | undefined

  if (isDev && useProxy) {
    const origin = isAbsolute ? new URL(apiBase).origin : 'http://localhost:3000'
    const route = isAbsolute ? (new URL(apiBase).pathname.replace(/\/+$/, '') || '/api') : '/api'
    const forward = { target: origin, changeOrigin: true, secure: false }
    // Uploaded images live on the same host, outside the API path
    proxy = { [route]: forward, '/api': forward, '/uploads': forward }
    console.log(`\n  API -> ${origin} (proxied via ${route})\n`)
  } else if (isDev) {
    console.log(`\n  API -> ${apiBase} (direct, no proxy — backend must allow CORS)\n`)
  }

  return {
    // Live, the storefront owns the domain root and this app is served from
    // /admin/. Built with base '/', index.html asks for /assets/*.js, which the
    // server answers with the storefront's index.html (text/html), so the
    // bundle never runs and the panel is blank. Dev stays at '/' (routes
    // already carry the /admin prefix, so no router basename is needed).
    base: env.BASE_PATH || (command === 'build' || isPreview ? '/admin/' : '/'),
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': `${import.meta.dirname}/src`,
      },
    },
    server: {
      port: 3001,
      proxy,
    },
  }
})
