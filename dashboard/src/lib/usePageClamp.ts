import { useEffect } from 'react'

/**
 * Keeps a server-paged list on a page that exists.
 *
 * Deleting (or approving) the last row of the last page left the list on a page
 * that no longer exists — "nothing here", with the pager gone and no way back.
 * This steps to the last real page.
 *
 * Only once the server has reported a total: while a page is still loading,
 * `totalPages` is a default of 1 and must not bounce the admin off the page they
 * just asked for.
 *
 * `Pagination` calls it itself; a page that hides `Pagination` when its list is
 * empty must call it too, or the hook never runs on exactly that empty page.
 */
export function usePageClamp(page: number, totalPages: number, total: number, setPage: (page: number) => void) {
  useEffect(() => {
    if (total > 0 && page > Math.max(1, totalPages)) setPage(Math.max(1, totalPages))
  }, [page, totalPages, total, setPage])
}
