import { useEffect } from 'react'
import { useAuthStore } from '@/store/auth.store'
import { isTokenExpired } from '@/lib/jwt'

/**
 * Whether the stored session can still talk to the API.
 *
 * The **access** token is allowed to be expired — the axios interceptor
 * refreshes it transparently on the first 401. The session is only dead once
 * the **refresh** token has expired, so that is what this checks.
 *
 * A dead session is cleared as a side effect, which is what stops the admin
 * shell from rendering a signed-in header (and a stale user name) for a session
 * every API call is about to reject.
 */
export function useHasLiveSession(): boolean {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const refreshToken = useAuthStore((s) => s.refreshToken)
  const logout = useAuthStore((s) => s.logout)

  const expired = isAuthenticated && isTokenExpired(refreshToken)

  useEffect(() => {
    if (expired) logout()
  }, [expired, logout])

  return isAuthenticated && !expired
}
