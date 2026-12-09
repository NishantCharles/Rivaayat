import { fetchDocument } from '@/api/client';

/* Print and PDF for the customer's invoice (M2). The API renders it as HTML
   behind the customer's token (no PDF dependency on the server), so:
   - Print loads it into a hidden frame on this page and prints that frame —
     no popup to block, and the dialog's "Save as PDF" works too;
   - PDF rasterises the same frame (html2canvas) into a paged A4 file (jsPDF).
     Both libraries load only when a PDF is asked for. */

const A4_PX = 794;              // 210 mm at 96 dpi
const A4_PT: [number, number] = [595.28, 841.89];
const MARGIN_PT = 24;
const CAPTURE_CSS = '.noprint, .no-print { display: none !important; } html, body { background: #fff !important; }';

async function loadFrame(path: string): Promise<HTMLIFrameElement> {
  const html = await (await fetchDocument(path)).text();
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.tabIndex = -1;
  Object.assign(frame.style, { position: 'fixed', left: '-10000px', top: '0', border: '0', width: `${A4_PX}px`, height: '1200px', visibility: 'hidden' });
  document.body.appendChild(frame);
  await new Promise<void>((resolve) => { frame.onload = () => resolve(); frame.srcdoc = html; });
  await frame.contentDocument?.fonts?.ready;
  return frame;
}

/** True when a rendered page came back empty or unreadable — the foreignObject
    renderer's failure modes (Safari taints such a canvas, so reading it throws). */
function isBlank(canvas: HTMLCanvasElement): boolean {
  try {
    return isEmpty(canvas);
  } catch {
    return true;
  }
}

function isEmpty(canvas: HTMLCanvasElement): boolean {
  const ctx = canvas.getContext('2d');
  if (!ctx || !canvas.width || !canvas.height) return true;
  const { data } = ctx.getImageData(0, 0, canvas.width, Math.min(canvas.height, 400));
  for (let i = 0; i < data.length; i += 16) if (data[i] < 200 || data[i + 1] < 200 || data[i + 2] < 200) return false;
  return true;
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
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return limit;
  const height = limit - from;
  if (height <= 0) return limit;
  const { data, width } = ctx.getImageData(0, from, canvas.width, height);
  for (let y = height - 1; y >= 0; y--) {
    let blank = true;
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      // Light enough to be paper or a hairline border (#eee) — not text.
      if (data[i] < 232 || data[i + 1] < 232 || data[i + 2] < 232) { blank = false; break; }
    }
    if (blank) return from + y + 1;
  }
  return limit;
}

export async function printDocument(path: string) {
  const frame = await loadFrame(path);
  const win = frame.contentWindow!;
  win.addEventListener('afterprint', () => setTimeout(() => frame.remove(), 1000), { once: true });
  setTimeout(() => frame.isConnected && frame.remove(), 10 * 60_000);
  win.focus();
  win.print();
}

export async function downloadDocumentPdf(path: string, filename: string) {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import('html2canvas'), import('jspdf')]);
  const frame = await loadFrame(path);
  try {
    const doc = frame.contentDocument!;
    const style = doc.createElement('style');
    style.textContent = CAPTURE_CSS;
    doc.head.appendChild(style);
    // The documents' compact print layout (body.pdf), so the file matches the printout.
    doc.body.classList.add('pdf');
    // Collapse the frame first: scrollHeight never reports less than the
    // frame's own height, so measuring a 1200px frame gave a short invoice a
    // blank second page. Then make it exactly as tall as the content.
    frame.style.height = '1px';
    const fullHeight = Math.ceil(doc.documentElement.scrollHeight);
    frame.style.height = `${fullHeight}px`;

    const scale = 2;
    const options = {
      scale, backgroundColor: '#ffffff', width: A4_PX, windowWidth: A4_PX, height: fullHeight, windowHeight: fullHeight, logging: false,
    };
    /* The browser's own engine draws the page (SVG foreignObject), so text,
       pills and barcodes land exactly where print puts them — html2canvas's
       own text layout dropped pill labels below their boxes. Documents are
       self-contained (inline CSS, inline SVG), which is what this mode needs.
       A browser that cannot do it gets the classic renderer, never nothing. */
    let canvas = await html2canvas(doc.body, { ...options, foreignObjectRendering: true }).catch(() => null);
    if (!canvas || isBlank(canvas)) canvas = await html2canvas(doc.body, options);

    const [pageW, pageH] = A4_PT;
    const contentW = pageW - MARGIN_PT * 2;
    const pxPerPt = A4_PX / contentW;
    const pagePx = (pageH - MARGIN_PT * 2) * pxPerPt;
    const pdf = new jsPDF({ unit: 'pt', format: 'a4', orientation: 'portrait', compress: true });

    let top = 0;
    let first = true;
    while (top < fullHeight - 4) {
      let bottom = Math.min(top + pagePx, fullHeight);
      if (bottom < fullHeight) {
        // End on a blank line in the bottom half of the page, never mid-row.
        bottom = blankRowAbove(canvas, Math.floor((top + pagePx * 0.5) * scale), Math.floor(bottom * scale)) / scale;
      }
      const slice = document.createElement('canvas');
      slice.width = canvas.width;
      slice.height = Math.ceil((bottom - top) * scale);
      const ctx = slice.getContext('2d')!;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, slice.width, slice.height);
      ctx.drawImage(canvas, 0, Math.floor(top * scale), canvas.width, slice.height, 0, 0, canvas.width, slice.height);
      if (!first) pdf.addPage('a4', 'portrait');
      pdf.addImage(slice.toDataURL('image/jpeg', 0.92), 'JPEG', MARGIN_PT, MARGIN_PT, contentW, (bottom - top) / pxPerPt);
      first = false;
      top = bottom;
    }
    pdf.save(filename.endsWith('.pdf') ? filename : `${filename}.pdf`);
  } finally {
    frame.remove();
  }
}
