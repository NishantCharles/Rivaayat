import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { Product } from '@/data/types';
import { IconClose } from '@/components/primitives/Icon';
import { UnitToggle } from '@/components/custom/MeasurementDiagram';
import { useQuery } from '@/lib/useQuery';
import { useCategories } from '@/lib/useCategories';
import { useBodyLock } from '@/lib/useBodyLock';
import { toUnit, type Unit } from '@/data/measurements';
import { chartFor, instant, sizeCharts, SIZE_MEASURES, type SizeChartRow } from '@/api/catalogue';

const MEASURE_LABEL: Record<typeof SIZE_MEASURES[number], string> = {
  chest: 'Chest', waist: 'Waist', hip: 'Hip', shoulder: 'Shoulder', sleeve: 'Sleeve', length: 'Length',
};

/** The size charts, under one cache key for the product page and the guide. */
export function useSizeCharts() {
  return useQuery('size-charts', sizeCharts, { initial: instant?.sizeCharts() });
}

/** The chart that applies to this product — its category's, or the nearest parent's. */
export function useProductChart(product: Product): SizeChartRow[] {
  const charts = useSizeCharts();
  const { all } = useCategories();
  const categoryId = all.find((c) => c.slug === product.category)?.id;
  return chartFor(categoryId, charts.data ?? [], all);
}

/* A size chart. Only the columns the admin filled for at least one size are
   shown — a column of dashes is noise. Stored in inches (the admin enters
   them so); centimetres are converted for display only. */
export function SizeChartTable({ rows, compact }: { rows: SizeChartRow[]; compact?: boolean }) {
  const [unit, setUnit] = useState<Unit>('in');
  const cols = SIZE_MEASURES.filter((k) => rows.some((r) => r.values[k] != null));
  return (
    <div className="stack-sm">
      <div className="cluster" style={{ justifyContent: 'space-between' }}>
        <p className="t-meta">Body measurements, in {unit === 'in' ? 'inches' : 'centimetres'}</p>
        <UnitToggle unit={unit} onUnit={setUnit} inline />
      </div>
      <div style={{ overflowX: 'auto' }}>
        <table className={compact ? 'table table-compact' : 'table'}>
          <thead>
            <tr>
              <th scope="col">Size</th>
              {cols.map((k) => <th key={k} scope="col">{MEASURE_LABEL[k]}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <th scope="row" style={{ color: 'var(--color-ink)', fontSize: 'var(--text-sm)' }}>{r.label}</th>
                {cols.map((k) => {
                  const v = r.values[k];
                  return <td key={k}>{v == null ? '—' : toUnit(v, unit)}</td>;
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function SizeGuideDrawer({ title, rows, onClose }: { title: string; rows: SizeChartRow[]; onClose: () => void }) {
  useBodyLock(true);
  return (
    <>
      <div className="backdrop" onClick={onClose} />
      <aside className="drawer" role="dialog" aria-modal="true" aria-label="Size guide">
        <div className="drawer__head">
          <p className="eyebrow">Size guide</p>
          <button className="icon-btn" onClick={onClose} aria-label="Close size guide"><IconClose /></button>
        </div>
        <div className="drawer__body stack-md">
          <h2 className="t-h3">{title}</h2>
          <SizeChartTable rows={rows} compact />
          <p className="t-sm" style={{ color: 'var(--color-ink-soft)' }}>
            Between two sizes, or none of them quite right? Every piece can be{' '}
            <Link to="/custom" className="link" onClick={onClose}>made to your measurements</Link> instead.
          </p>
        </div>
      </aside>
    </>
  );
}
