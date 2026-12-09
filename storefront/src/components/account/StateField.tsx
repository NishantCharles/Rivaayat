import { INDIAN_STATES, indianState } from '@/lib/validation';
import { cx } from '@/lib/utils';

/* The state of an Indian address, picked from the 36 states and union
   territories rather than typed — free text let "tstttttttt" through to an
   order no courier could route. Laid out like `Field` (label, error wired for
   screen readers). A saved address typed before the list ("rajasthan") opens on
   its canonical name; one that names no state opens empty and must be chosen. */
export function StateField({ id, value, onChange, error }: {
  id: string;
  value: string;
  onChange: (state: string) => void;
  error?: string;
}) {
  return (
    <div>
      <label className="field-label" htmlFor={id}>State</label>
      <select id={id} className={cx('select', error && 'input-error')} autoComplete="address-level1"
              aria-invalid={!!error || undefined} aria-describedby={error ? `${id}-error` : undefined}
              value={indianState(value)} onChange={(e) => onChange(e.target.value)}>
        <option value="">Choose a state…</option>
        {INDIAN_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
      </select>
      {error && <p id={`${id}-error`} className="field-error">{error}</p>}
    </div>
  );
}
