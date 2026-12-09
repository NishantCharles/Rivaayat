import { useState } from 'react'
import { openHtmlDocument } from '@/lib/download'
import { downloadPdfDocument, printHtmlDocument, type PaperSize } from '@/lib/documents'
import { getErrorMessage } from '@/lib/error'
import { btnType } from '@/lib/ui'

/* One joined control (View | Print | PDF) rather than three loose boxes:
   shared hairlines, one height, so a stack of documents reads as a table. */
const segment: React.CSSProperties = {
  background: 'white', color: 'var(--color-text)', border: '1px solid var(--color-border-strong)',
  height: '2.75rem', padding: '0 1rem', fontSize: '0.75rem', fontWeight: 600, cursor: 'pointer',
  fontFamily: 'var(--font-body)', whiteSpace: 'nowrap', display: 'inline-flex', alignItems: 'center',
  justifyContent: 'center', minWidth: '4.5rem', ...btnType,
}
/** Every segment after the first overlaps its neighbour's border, so the seams are one hairline. */
const joined = (i: number): React.CSSProperties => (i === 0 ? {} : { marginLeft: -1 })

/** The width the label column takes, so stacked rows line their controls up. */
export const DOCUMENT_LABEL_WIDTH = '7.5rem'

type Kind = 'view' | 'print' | 'pdf'

/**
 * View / Print / PDF for one server-rendered document (invoice, packing slip,
 * manifest, label). `filename` is the PDF's name without the extension.
 *
 * `compact` drops View and the label (table rows, the shipment block) and names
 * the document on the buttons instead.
 */
export function DocumentActions({ label, url, filename, paper = 'a4', compact = false, labelWidth = DOCUMENT_LABEL_WIDTH }: {
  label: string
  url: string
  filename: string
  paper?: PaperSize
  compact?: boolean
  /** fixed so stacked rows align; 'auto' where a single row sits inline (page header) */
  labelWidth?: string
}) {
  const [busy, setBusy] = useState<Kind | null>(null)
  const [error, setError] = useState('')

  const run = async (kind: Kind) => {
    setBusy(kind)
    setError('')
    try {
      if (kind === 'view') await openHtmlDocument(url, filename)
      else if (kind === 'print') await printHtmlDocument(url, paper)
      else await downloadPdfDocument(url, filename, paper)
    } catch (e: unknown) {
      setError(getErrorMessage(e))
    } finally {
      setBusy(null)
    }
  }

  const lower = label.toLowerCase()
  const buttons: { kind: Kind; text: string; busyText: string; aria: string }[] = [
    ...(compact ? [] : [{ kind: 'view' as const, text: 'View', busyText: 'Opening…', aria: `View ${lower}` }]),
    { kind: 'print', text: compact ? `Print ${lower}` : 'Print', busyText: 'Preparing…', aria: `Print ${lower}` },
    { kind: 'pdf', text: compact ? `${label} PDF` : 'PDF', busyText: 'Making PDF…', aria: `Download ${lower} as PDF` },
  ]

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.375rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
        {!compact && (
          <span style={{ width: labelWidth, flex: 'none', fontSize: '0.875rem', fontWeight: 600, color: 'var(--color-text)' }}>
            {label}
          </span>
        )}
        <div role="group" aria-label={label} style={{ display: 'inline-flex' }}>
          {buttons.map((b, i) => (
            <button
              key={b.kind}
              type="button"
              aria-label={b.aria}
              disabled={busy !== null}
              onClick={() => void run(b.kind)}
              style={{ ...segment, ...joined(i), opacity: busy !== null && busy !== b.kind ? 0.55 : 1, cursor: busy ? 'wait' : 'pointer' }}
            >
              {busy === b.kind ? b.busyText : b.text}
            </button>
          ))}
        </div>
      </div>
      {error && <span style={{ fontSize: '0.8125rem', color: 'var(--color-error)', paddingLeft: compact || labelWidth === 'auto' ? 0 : `calc(${labelWidth} + 0.75rem)` }}>{error}</span>}
    </div>
  )
}
