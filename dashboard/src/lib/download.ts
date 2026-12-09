import { api } from '@/lib/axios'

/**
 * Downloads a CSV from an authenticated endpoint.
 *
 * ⚠️ A plain `<a href>` cannot be used for these: the export routes need the
 * Bearer token, and a link carries no headers — it would land on the login
 * screen instead of a file. So the file is fetched through axios (which adds
 * the token and refreshes it on 401 like any other call), then handed to the
 * browser as a blob.
 *
 * The filename comes from the server's `Content-Disposition` when it sends one,
 * so the date stamp is the server's, not the browser's.
 */
export async function downloadCsv(
  url: string,
  params: Record<string, unknown> | undefined,
  fallbackName: string,
): Promise<void> {
  // Exports of a long date range take more than the shared 5 s timeout.
  const res = await api.get(url, { params, responseType: 'blob', timeout: 120_000 })

  const disposition = String(res.headers?.['content-disposition'] ?? '')
  const match = /filename="?([^"]+)"?/.exec(disposition)
  const filename = match?.[1] ?? `${fallbackName}.csv`

  const href = URL.createObjectURL(res.data as Blob)
  const link = document.createElement('a')
  link.href = href
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  // Freed on the next tick — revoking immediately can cancel the download in
  // some browsers before it has read the blob.
  setTimeout(() => URL.revokeObjectURL(href), 1000)
}

/**
 * Opens an authenticated HTML document (invoice, packing slip) in a new tab.
 *
 * ⚠️ Same problem as `downloadCsv`, different ending: the route needs the Bearer
 * token, so a plain `<a target="_blank">` would open the login page. The
 * document is fetched through axios and handed to the tab as a blob URL.
 *
 * ⚠️ **The tab is opened synchronously, before the await.** `window.open()`
 * called after a network round trip is no longer attributable to the click and
 * every popup blocker kills it. Opening first and setting `location` later is
 * what makes this work.
 *
 * `_blank` rather than a download: these documents are meant to be read and
 * printed to PDF from the browser. A saved .html file helps nobody.
 */
export async function openHtmlDocument(url: string, fallbackName: string): Promise<void> {
  const tab = window.open('', '_blank')

  let blobUrl: string | null = null
  try {
    const res = await api.get(url, { responseType: 'blob' })
    blobUrl = URL.createObjectURL(res.data as Blob)

    if (tab) {
      tab.location.href = blobUrl
    } else {
      // Popup blocked. Falling back to a download beats failing silently — the
      // admin still gets the document, just not in a tab.
      const link = document.createElement('a')
      link.href = blobUrl
      link.download = `${fallbackName}.html`
      document.body.appendChild(link)
      link.click()
      link.remove()
    }
  } catch (err) {
    // The blank tab must not be left sitting there after a failure.
    tab?.close()
    throw err
  } finally {
    // Revoked well after the tab has loaded it; revoking immediately leaves a
    // blank page in some browsers.
    if (blobUrl) setTimeout(() => URL.revokeObjectURL(blobUrl as string), 60_000)
  }
}
