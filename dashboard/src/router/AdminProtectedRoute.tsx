import { useEffect } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuthStore } from '@/store/auth.store'
import { authService } from '@/services/auth.service'
import { useHasLiveSession } from './useHasLiveSession'

/**
 * Admin/staff gate.
 *
 * ⚠️ This used to auto-sign-in a fake admin whenever `import.meta.env.DEV` was
 * set, complete with a made-up `'dev-access-token'`. The dashboard then rendered
 * for anyone visiting /admin while every API call 401'd — and because the effect
 * re-ran straight after `logout()`, the Sign out button appeared to do nothing.
 * Never reintroduce a dev bypass here; log in with a real account instead.
 */
export default function AdminProtectedRoute() {
  const hasSession = useHasLiveSession()
  const user = useAuthStore((s) => s.user)
  const refreshToken = useAuthStore((s) => s.refreshToken)
  const logout = useAuthStore((s) => s.logout)
  const location = useLocation()

  const notStaff = hasSession && !!user && user.role !== 'admin' && user.role !== 'staff'

  // A customer session has nowhere to go in this app, and redirecting it
  // anywhere loops (GuestRoute sends signed-in users back to /admin). So end
  // it: revoke the refresh token, clear the store, and the !hasSession branch
  // below then sends the visitor to /login. Such a session can only be left
  // over from before this app dropped its storefront; LoginPage refuses new ones.
  useEffect(() => {
    if (!notStaff) return
    if (refreshToken) authService.logout(refreshToken).catch(() => { /* already invalid */ })
    logout()
  }, [notStaff, refreshToken, logout])

  if (!hasSession) {
    return <Navigate to="/login" state={{ from: location.pathname + location.search }} replace />
  }

  if (notStaff) return null

  return <Outlet />
}
