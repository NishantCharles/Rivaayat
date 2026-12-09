import axios from 'axios'
import { useAuthStore } from '@/store/auth.store'
import { isTokenExpired } from '@/lib/jwt'
import { DEMO } from '@/demo/flag'
import { demoAdapter } from '@/demo/adapter'

const RAW_API_BASE = (import.meta.env.VITE_API_BASE_URL as string) || 'http://localhost:3000/api/v1'

// In dev, drop the origin off an absolute base URL ("https://host/api/v1" ->
// "/api/v1") so requests stay same-origin and go through Vite's proxy — that is
// what avoids CORS when pointing a local frontend at the live backend.
// vite.config.ts derives the proxy target from this same variable.
//
// Set VITE_USE_PROXY=false to call the backend directly instead: DevTools then
// shows the real backend URL, but that backend has to allow this dev origin.
// Production builds always keep the absolute URL — no dev server to proxy.
const USE_PROXY = import.meta.env.VITE_USE_PROXY !== 'false'

export const API_BASE =
  import.meta.env.DEV && USE_PROXY && /^https?:\/\//i.test(RAW_API_BASE)
    ? new URL(RAW_API_BASE).pathname.replace(/\/+$/, '')
    : RAW_API_BASE

export const api = axios.create({
  baseURL: API_BASE,
  headers: { 'Content-Type': 'application/json' },
  timeout: 5000,
  // The public demo answers every call in the browser from sample data.
  ...(DEMO ? { adapter: demoAdapter } : {}),
})


// Attach access token to every request
api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

let isRefreshing = false
let queue: Array<{ resolve: (token: string) => void; reject: (err: unknown) => void }> = []

// Auto-refresh access token on 401
api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config

    if (error.response?.status !== 401 || original._retry) {
      return Promise.reject(error)
    }

    // A missing or already-expired refresh token means the session is over.
    // Clearing it here is what makes the route guards bounce to /login instead
    // of leaving a signed-in shell on screen with every request failing.
    const refreshToken = useAuthStore.getState().refreshToken
    if (isTokenExpired(refreshToken)) {
      useAuthStore.getState().logout()
      return Promise.reject(error)
    }

    if (isRefreshing) {
      return new Promise((resolve, reject) => {
        queue.push({
          resolve: (token) => {
            original.headers.Authorization = `Bearer ${token}`
            resolve(api(original))
          },
          reject,
        })
      })
    }

    original._retry = true
    isRefreshing = true

    try {
      const { data } = await axios.post(
        `${API_BASE}/auth/refresh`,
        { refreshToken },
      )
      const newAccess: string = data.data.accessToken
      const newRefresh: string = data.data.refreshToken
      useAuthStore.getState().setTokens(newAccess, newRefresh)
      queue.forEach(({ resolve }) => resolve(newAccess))
      queue = []
      original.headers.Authorization = `Bearer ${newAccess}`
      return api(original)
    } catch (refreshErr) {
      queue.forEach(({ reject }) => reject(refreshErr))
      queue = []
      useAuthStore.getState().logout()
      return Promise.reject(error)
    } finally {
      isRefreshing = false
    }
  },
)
