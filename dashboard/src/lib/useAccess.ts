import { useQuery } from '@tanstack/react-query'
import { useAuthStore } from '@/store/auth.store'
import { dashboardService } from '@/services/dashboard.service'

/**
 * What the signed-in admin or staff member may use, for hiding what they
 * cannot. A convenience only: every endpoint enforces its own permission, so a
 * wrong answer here can show a link that 403s but never grants an action.
 *
 * ⚠️ Fails open. Until the answer arrives — or if it cannot be had (an older
 * API without the endpoint, a network error) — `can()` says yes, which is how
 * the panel behaved before permissions were known. Failing closed would leave a
 * staff member with an empty menu over a blip.
 */
export function useAccess() {
  const user = useAuthStore((s) => s.user)
  const query = useQuery({
    // Keyed by user so a different sign-in on the same tab never reads the
    // previous person's permissions from the cache.
    queryKey: ['admin', 'me', 'access', user?.id],
    queryFn: () => dashboardService.access(),
    enabled: !!user,
    staleTime: 60_000,
    // A role edit should reach an open panel without a reload.
    refetchOnWindowFocus: true,
    retry: (count, error) => (error as { response?: { status?: number } })?.response?.status !== 403 && count < 1,
  })

  const known = query.data ? new Set(query.data.permissions) : null
  const isAdmin = user?.role === 'admin'

  /** True when the user holds any of `keys` (no keys: always true). */
  const can = (...keys: string[]) => isAdmin || !known || keys.length === 0 || keys.some((k) => known.has(k))

  /** The API refused even this read: the account is no longer admin or staff. */
  const revoked = (query.error as { response?: { status?: number } } | null)?.response?.status === 403

  return { can, isAdmin, loaded: !!known, revoked }
}
