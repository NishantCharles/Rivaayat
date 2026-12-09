import type { ShipmentTrack } from '@/data/types';

const SHIPMENT_LABEL: Record<ShipmentTrack['status'], string> = {
  booked: 'Booked with the courier',
  in_transit: 'In transit',
  delivered: 'Delivered',
  failed: 'Delivery attempt failed',
};

const when = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '';

/* The parcel's journey (FR-9.3): courier, AWB and every checkpoint, newest
   first. The courier's own wording is shown as-is — "Reached Jodhpur hub"
   tells a customer more than our "in transit" ever could. */
export function TrackingTimeline({ shipments }: { shipments: ShipmentTrack[] }) {
  if (!shipments.length) {
    return <p className="t-sm" style={{ color: 'var(--color-ink-muted)' }}>Tracking appears here once your order has been handed to the courier.</p>;
  }
  return (
    <div className="stack-lg">
      {shipments.map((s) => (
        <div key={s.id} className="stack-sm">
          <div className="cluster" style={{ justifyContent: 'space-between' }}>
            <p className="t-sm" style={{ color: 'var(--color-ink)' }}>
              {s.courier || 'Courier'}
              {s.trackingNumber && <> · AWB {s.trackingUrl
                ? <a className="link" href={s.trackingUrl} target="_blank" rel="noopener noreferrer">{s.trackingNumber}</a>
                : s.trackingNumber}</>}
            </p>
            <span className="badge">{SHIPMENT_LABEL[s.status]}</span>
          </div>
          {s.checkpoints.length > 0 && (
            <ol className="timeline">
              {s.checkpoints.map((c, i) => (
                <li key={i} className={i === 0 ? 'is-latest' : undefined}>
                  <p className="t-sm">{c.description || SHIPMENT_LABEL[c.status as ShipmentTrack['status']] || c.status}</p>
                  <p className="t-meta">{[when(c.at), c.location].filter(Boolean).join(' · ')}</p>
                </li>
              ))}
            </ol>
          )}
        </div>
      ))}
    </div>
  );
}
