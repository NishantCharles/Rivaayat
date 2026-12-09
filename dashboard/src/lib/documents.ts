import { api } from '@/lib/axios'

/**
 * Print and PDF for the server's HTML documents — invoice, packing slip,
 * dispatch manifest, shipping label.
 *
 * The API renders these as HTML on purpose (no native PDF dependency on the
 * IIS host — see the backend CLAUDE.md). The browser does the rest:
 * - **Print**: the document is loaded into a hidden same-page frame and that
 *   frame is printed, so there is no popup to block and the print dialog's
 *   "Save as PDF" also works.
 * - **PDF**: the same frame is rasterised (html2canvas) and paged into a real
 *   .pdf file (jsPDF) that downloads directly. Both libraries are imported only
 *   when someone asks for a PDF, so they never weigh on the panel's first load.
 *
 * ⚠️ Fetched through axios, never a plain link: the routes need the Bearer
 * token (same reason as `downloadCsv` / `openHtmlDocument`).
 */

export type PaperSize = 'a4' | 'label'

/** CSS px at 96 dpi. A4 is 210 mm wide; a courier label 4 in. */
const FRAME_WIDTH: Record<PaperSize, number> = { a4: 794, label: 384 }
/** jsPDF page size in points (1 pt = 1/72 in). */
const PDF_FORMAT: Record<PaperSize, [number, number]> = { a4: [595.28, 841.89], label: [288, 432] }
/** Blank border the PDF leaves around the document, in points. */
const PDF_MARGIN: Record<PaperSize, number> = { a4: 24, label: 0 }

/* What the screen view shows but paper must not: the documents' own
   "noprint"/"no-print" hints, the grey desk behind the label, and the label's
   screen border (the label stock is the border). */
const CAPTURE_CSS = `
  .noprint, .no-print { display: none !important; }
  html, body { background: #fff !important; }
  body.paper-label { padding: 0 !important; }
  body.paper-label .label { margin: 0 !important; border: 0 !important; }
`

async function fetchHtml(url: string): Promise<string> {
  const res = await api.get(url, { responseType: 'text', transformResponse: (d) => d })
  return String(res.data)
}

/** Loads the document into an off-screen frame (not display:none — that would not lay out or print). */
async function loadFrame(html: string, paper: PaperSize): Promise<HTMLIFrameElement> {
  const frame = document.createElement('iframe')
  frame.setAttribute('aria-hidden', 'true')
  frame.tabIndex = -1
  Object.assign(frame.style, {
    position: 'fixed', left: '-10000px', top: '0', border: '0',
    width: `${FRAME_WIDTH[paper]}px`, height: '1200px', visibility: 'hidden',
  })
  document.body.appendChild(frame)
  await new Promise<void>((resolve) => {
    frame.onload = () => resolve()
    frame.srcdoc = html
  })
  const doc = frame.contentDocument!
  if (paper === 'label') doc.body.classList.add('paper-label')
  // Fonts settle before anything is measured, or the PDF wraps differently.
  await doc.fonts?.ready
  return frame
}

/** Opens the print dialog for a document. */
export async function printHtmlDocument(url: string, paper: PaperSize = 'a4'): Promise<void> {
  const frame = await loadFrame(await fetchHtml(url), paper)
  const win = frame.contentWindow!
  // Frames are removed after the dialog closes; the timeout covers browsers
  // that never fire afterprint for a frame.
  const cleanup = () => setTimeout(() => frame.remove(), 1000)
  win.addEventListener('afterprint', cleanup, { once: true })
  setTimeout(() => frame.isConnected && frame.remove(), 10 * 60_000)
  win.focus()
  win.print()
}

/** True when a rendered page came back empty or unreadable — the foreignObject
    renderer's failure modes (Safari taints such a canvas, so reading it throws). */
function isBlank(canvas: HTMLCanvasElement): boolean {
  try {
    return isEmpty(canvas)
  } catch {
    return true
  }
}

function isEmpty(canvas: HTMLCanvasElement): boolean {
  const ctx = canvas.getContext('2d')
  if (!ctx || !canvas.width || !canvas.height) return true
  const { data } = ctx.getImageData(0, 0, canvas.width, Math.min(canvas.height, 400))
  for (let i = 0; i < data.length; i += 16) if (data[i] < 200 || data[i + 1] < 200 || data[i + 2] < 200) return false
  return true
}

/**
 * Where a page may end, found in the rendered pixels rather than the DOM.
 *
 * html2canvas lays the document out again in its own copy, and its line
 * heights drift a pixel or two per row from the frame's — measured DOM row
 * bottoms ended up cutting rows in half by page 3. A pixel row that is blank
 * across the whole width is, by definition, between two lines of content, so
 * the page ends at the lowest such row in the bottom half of the page.
 * Returns a canvas y (device px), or `limit` when no blank row exists.
 */
function blankRowAbove(canvas: HTMLCanvasElement, from: number, limit: number): number {
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return limit
  const height = limit - from
  if (height <= 0) return limit
  const { data, width } = ctx.getImageData(0, from, canvas.width, height)
  for (let y = height - 1; y >= 0; y--) {
    let blank = true
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4
      // Light enough to be paper or a hairline border (#eee) — not text.
      if (data[i] < 232 || data[i + 1] < 232 || data[i + 2] < 232) { blank = false; break }
    }
    if (blank) return from + y + 1
  }
  return limit
}

/** Renders a document to a real .pdf file and downloads it. */
export async function downloadPdfDocument(url: string, filename: string, paper: PaperSize = 'a4'): Promise<void> {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import('html2canvas'), import('jspdf')])
  const frame = await loadFrame(await fetchHtml(url), paper)
  try {
    const doc = frame.contentDocument!
    const style = doc.createElement('style')
    style.textContent = CAPTURE_CSS
    doc.head.appendChild(style)
    // The documents' compact print layout (body.pdf), so the file matches the printout.
    doc.body.classList.add('pdf')

    // Anything wider than the paper (a long unbreakable figure, a wide table)
    // used to be cut at the frame's edge: html2canvas captures `width` px and
    // no more, so a bulk manifest lost its right-hand column. Capture the
    // document's full width instead; the page scale below then shrinks it to
    // fit the paper. A document that fits keeps exactly the paper width.
    let width = FRAME_WIDTH[paper]
    const contentWidth = Math.ceil(doc.documentElement.scrollWidth)
    if (contentWidth > width) {
      width = contentWidth
      frame.style.width = `${width}px`
    }
    // Collapse the frame first: scrollHeight never reports less than the
    // frame's own height, so measuring a 1200px frame gave a short invoice a
    // blank second page. Then make it exactly as tall as the content.
    frame.style.height = '1px'
    const fullHeight = Math.ceil(doc.documentElement.scrollHeight)
    frame.style.height = `${fullHeight}px`

    const scale = 2 // crisp text without a huge file
    const options = {
      scale, backgroundColor: '#ffffff', width, windowWidth: width,
      height: fullHeight, windowHeight: fullHeight, useCORS: true, logging: false,
    }
    /* The browser's own engine draws the page (SVG foreignObject), so text,
       pills and barcodes land exactly where print puts them — html2canvas's
       own text layout dropped pill labels below their boxes. Documents are
       self-contained (inline CSS, inline SVG), which is what this mode needs.
       A browser that cannot do it gets the classic renderer, never nothing. */
    let canvas = await html2canvas(doc.body, { ...options, foreignObjectRendering: true }).catch(() => null)
    if (!canvas || isBlank(canvas)) canvas = await html2canvas(doc.body, options)

    const [pageW, pageH] = PDF_FORMAT[paper]
    const margin = PDF_MARGIN[paper]
    const pdf = new jsPDF({ unit: 'pt', format: [pageW, pageH], orientation: 'portrait', compress: true })
    const contentW = pageW - margin * 2
    const contentH = pageH - margin * 2
    const pxPerPt = width / contentW // CSS px of document per PDF point
    const pagePx = contentH * pxPerPt // CSS px of document per page

    let top = 0
    let first = true
    while (top < fullHeight - 4) {
      let bottom = Math.min(top + pagePx, fullHeight)
      if (bottom < fullHeight) {
        // End on a blank line in the bottom half of the page, never mid-row.
        const limit = Math.floor(bottom * scale)
        const cut = blankRowAbove(canvas, Math.floor((top + pagePx * 0.5) * scale), limit)
        bottom = cut / scale
      }
      const sliceHeight = bottom - top
      const slice = document.createElement('canvas')
      slice.width = canvas.width
      slice.height = Math.ceil(sliceHeight * scale)
      const ctx = slice.getContext('2d')!
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, slice.width, slice.height)
      ctx.drawImage(canvas, 0, Math.floor(top * scale), canvas.width, slice.height, 0, 0, canvas.width, slice.height)

      if (!first) pdf.addPage([pageW, pageH], 'portrait')
      pdf.addImage(slice.toDataURL('image/jpeg', 0.92), 'JPEG', margin, margin, contentW, sliceHeight / pxPerPt)
      first = false
      top = bottom
    }

    pdf.save(filename.endsWith('.pdf') ? filename : `${filename}.pdf`)
  } finally {
    frame.remove()
  }
}
