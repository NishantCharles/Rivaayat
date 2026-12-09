import { KurtaFlat } from './GarmentFlat';
import type { MeasurePoint, Unit } from '@/data/measurements';

/** The flat plus its numbered markers, guide lines, and the unit toggle.
    Only points that carry a marker are drawn; their number is their position
    in the full field list, so the drawing and the list always agree. */
export function MeasurementDiagram({ points, active, onActivate, unit, onUnit }: {
  points: MeasurePoint[];
  active: string | null;
  onActivate: (id: string | null) => void;
  unit: Unit;
  onUnit: (u: Unit) => void;
}) {
  const marked = points.map((p, i) => ({ p, n: i + 1 })).filter(({ p }) => p.marker);
  const focusField = (id: string) => document.getElementById(`fit-${id}`)?.focus();

  return (
    <div className="fit-stage">
      <svg viewBox="0 0 620 860" className="fit-flat"
           role="img" aria-label="Kurta front view with numbered measurement points">
        <KurtaFlat />

        {marked.map(({ p }) => p.marker?.guide && (
          <line key={p.id} x1={p.marker.guide.x1} y1={p.marker.guide.y1} x2={p.marker.guide.x2} y2={p.marker.guide.y2}
                className="fit-guide" data-on={active === p.id} />
        ))}

        {marked.map(({ p, n }) => (
          <g key={p.id} className="fit-marker" data-on={active === p.id}
             role="button" tabIndex={0}
             aria-label={`${n}. ${p.label}. ${p.how}`}
             onMouseEnter={() => onActivate(p.id)}
             onMouseLeave={() => onActivate(null)}
             onFocus={() => onActivate(p.id)}
             onBlur={() => onActivate(null)}
             onClick={() => focusField(p.id)}
             onKeyDown={(e) => {
               if (e.key === 'Enter' || e.key === ' ') {
                 e.preventDefault();
                 focusField(p.id);
               }
             }}>
            <circle cx={p.marker!.x} cy={p.marker!.y} r={14} />
            <text x={p.marker!.x} y={p.marker!.y + 1}>{n}</text>
          </g>
        ))}
      </svg>

      <UnitToggle unit={unit} onUnit={onUnit} />
    </div>
  );
}

export function UnitToggle({ unit, onUnit, inline }: { unit: Unit; onUnit: (u: Unit) => void; inline?: boolean }) {
  return (
    <div className="fit-units" data-inline={inline || undefined} role="group" aria-label="Measurement units">
      <button type="button" aria-pressed={unit === 'in'} onClick={() => onUnit('in')}>Inch</button>
      <button type="button" aria-pressed={unit === 'cm'} onClick={() => onUnit('cm')}>cm</button>
    </div>
  );
}
