import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/primitives/Button';
import { LoadError, Notice, Spinner } from '@/components/primitives/States';
import { UnitToggle } from '@/components/custom/MeasurementDiagram';
import { Field } from '@/components/account/Field';
import { useQuery, setQueryData } from '@/lib/useQuery';
import { formatDate } from '@/lib/utils';
import {
  GARMENTS, fromCm, fromProfileData, outOfRange, parseMeasure, pointsFor, profileNamed, toInches, toProfileData, toUnit,
  type MeasurePoint, type Unit,
} from '@/data/measurements';
import { useLeaveWarning } from '@/lib/useLeaveWarning';
import { createProfile, deleteProfile, listProfiles, updateProfile, type MeasurementProfile } from '@/api/account';
import { errorText } from '@/api/client';

const KEY = 'me:measurements';

/* FR-4.4 — saved measurement profiles. Stored in centimetres keyed by name
   (see api/account.ts); shown and typed in whichever unit the customer picks. */
export function MeasurementsPage() {
  const q = useQuery(KEY, listProfiles);
  const [unit, setUnit] = useState<Unit>('in');
  const [editing, setEditing] = useState<MeasurementProfile | 'new' | null>(null);
  const [msg, setMsg] = useState('');

  const saved = (p: MeasurementProfile, text: string) => {
    setQueryData<MeasurementProfile[]>(KEY, (prev = []) =>
      prev.some((x) => x.id === p.id) ? prev.map((x) => (x.id === p.id ? p : x)) : [p, ...prev]);
    setEditing(null);
    setMsg(text);
  };
  const removed = (id: string) => {
    setQueryData<MeasurementProfile[]>(KEY, (prev = []) => prev.filter((x) => x.id !== id));
    setMsg('Measurements deleted.');
  };

  return (
    <div className="stack-lg">
      <div className="account-section-head">
        <h2 className="t-h3">Saved measurements</h2>
        <div className="cluster" style={{ gap: '0.75rem' }}>
          {/* Hidden while editing: the editor converts typed values when the unit flips, this toggle would not. */}
          {editing === null && <UnitToggle unit={unit} onUnit={setUnit} inline />}
          {editing === null && q.data && q.data.length > 0 && (
            <Button size="sm" variant="secondary" onClick={() => { setEditing('new'); setMsg(''); }}>Add measurements</Button>
          )}
        </div>
      </div>

      {msg && <Notice tone="success">{msg}</Notice>}

      {editing !== null ? (
        <ProfileEditor profile={editing === 'new' ? null : editing} others={q.data} unit={unit} onUnit={setUnit}
                       onCancel={() => setEditing(null)} onSaved={saved} />
      ) : q.loading ? <Spinner label="Loading measurements" />
        : q.error ? <LoadError error={q.error} onRetry={q.reload} title="Your measurements did not load" />
        : q.data!.length === 0 ? (
          <div className="account-empty stack-md">
            <p className="t-lead">No measurements saved yet.</p>
            <p className="t-sm" style={{ color: 'var(--color-ink-soft)' }}>
              Save a set here, or from any piece's <em>Order in your measurements</em> page, and use it for every order after.
            </p>
            <div className="cluster" style={{ gap: '0.75rem' }}>
              <Button onClick={() => { setEditing('new'); setMsg(''); }}>Add measurements</Button>
              <Link to="/custom" className="btn btn-secondary">How custom orders work</Link>
            </div>
          </div>
        ) : (
          <ul className="account-grid">
            {q.data!.map((p) => (
              <ProfileCard key={p.id} profile={p} unit={unit}
                           onEdit={() => { setEditing(p); setMsg(''); }} onDeleted={() => removed(p.id)} />
            ))}
          </ul>
        )}
    </div>
  );
}

function ProfileCard({ profile, unit, onEdit, onDeleted }: {
  profile: MeasurementProfile; unit: Unit; onEdit: () => void; onDeleted: () => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const entries = Object.entries(profile.measurementData ?? {}).filter(([, v]) => typeof v === 'number');

  const remove = async () => {
    setBusy(true);
    setError('');
    try {
      await deleteProfile(profile.id);
      onDeleted();
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
      setConfirming(false);
    }
  };

  return (
    <li className="card card-bordered card-pad stack-sm">
      <div className="cluster" style={{ justifyContent: 'space-between', alignItems: 'baseline' }}>
        <p className="t-h4">{profile.name}</p>
        <span className="t-meta">{formatDate(profile.createdAt)}</span>
      </div>
      {entries.length ? (
        <dl className="measure-list">
          {entries.map(([k, cm]) => (
            <div key={k}><dt>{k}</dt><dd>{fromCm(cm, unit)} {unit}</dd></div>
          ))}
        </dl>
      ) : <p className="t-sm" style={{ color: 'var(--color-ink-muted)' }}>No numbers in this set yet.</p>}
      {error && <p className="field-error">{error}</p>}
      {confirming ? (
        <div className="cluster" style={{ gap: '0.75rem' }}>
          <span className="t-sm">Delete “{profile.name}”?</span>
          <button className="t-sm link" disabled={busy} onClick={remove}>Delete</button>
          <button className="t-sm link-quiet" disabled={busy} onClick={() => setConfirming(false)}>Keep it</button>
        </div>
      ) : (
        <div className="cluster" style={{ gap: '1rem' }}>
          <button className="t-sm link" onClick={onEdit}>Edit</button>
          <button className="t-sm link" onClick={() => setConfirming(true)}>Delete</button>
        </div>
      )}
    </li>
  );
}

function ProfileEditor({ profile, others, unit, onUnit, onCancel, onSaved }: {
  profile: MeasurementProfile | null;
  /** The customer's saved sets, for the one-name-per-set check. */
  others: MeasurementProfile[] | undefined;
  unit: Unit;
  onUnit: (u: Unit) => void;
  onCancel: () => void;
  onSaved: (p: MeasurementProfile, msg: string) => void;
}) {
  const [garment, setGarment] = useState(GARMENTS[0].slug);
  const [name, setName] = useState(profile?.name ?? '');
  /* An existing set is edited field by field, whatever garment it was taken
     for; a new one starts from the garment's standard list. */
  const points: MeasurePoint[] = useMemo(() => profile
    ? pointsFor('', Object.keys(profile.measurementData ?? {}).map((n, i) => ({ id: String(i), name: n, unit: 'cm', isRequired: false })))
    : pointsFor(garment).map((p) => ({ ...p, required: false })),
  [profile, garment]);
  const [initialValues] = useState<Record<string, string>>(() => (profile ? fromProfileData(points, profile.measurementData, unit) : {}));
  const [values, setValues] = useState(initialValues);
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const switchUnit = (next: Unit) => {
    if (next === unit) return;
    setValues((prev) => Object.fromEntries(Object.entries(prev).map(([k, v]) => {
      const n = parseMeasure(v);
      return [k, Number.isNaN(n) ? v : String(toUnit(toInches(n, unit), next))];
    })));
    onUnit(next);
  };

  /* Text that is not a number gets its own message, not the range one. */
  const typed = points.filter((p) => values[p.id]?.trim());
  const notNumber = typed.filter((p) => Number.isNaN(parseMeasure(values[p.id])));
  const outside = typed.filter((p) => !notNumber.includes(p) && outOfRange(p, parseMeasure(values[p.id]), unit));
  const invalid = typed.filter((p) => notNumber.includes(p) || outside.includes(p));
  const data = toProfileData(points, values, unit);
  /* Two sets under one name cannot be told apart when picking one at the fit
     page or the bag; the API refuses it too. A set that already shared its
     name before this rule keeps saving under that name. */
  const taken = name.trim() && name.trim() !== profile?.name ? profileNamed(others, name, profile?.id) : undefined;
  const nameErr = !submitted ? ''
    : !name.trim() ? 'Give this set a name, such as “My wedding fit”.'
    : taken ? `You already have measurements named “${taken.name}”. Choose another name, or edit that set instead.`
    : '';

  /* Unsaved edits: confirm before the tab reloads or closes. */
  useLeaveWarning(!busy && (name !== (profile?.name ?? '') || JSON.stringify(values) !== JSON.stringify(initialValues)));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    setError('');
    if (!name.trim() || taken || invalid.length) return;
    if (!Object.keys(data).length) { setError('Enter at least one measurement.'); return; }
    setBusy(true);
    try {
      /* The editor shows every number in the set, so saving replaces the data
         wholesale — a cleared field is meant to go. */
      const p = profile ? await updateProfile(profile.id, { name: name.trim(), measurementData: data })
                        : await createProfile(name, data);
      onSaved(p, profile ? 'Measurements updated.' : 'Measurements saved.');
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  };

  return (
    <form className="stack-md account-form" onSubmit={submit} noValidate>
      <h3 className="t-h4">{profile ? `Edit “${profile.name}”` : 'New measurements'}</h3>
      {error && <Notice tone="error">{error}</Notice>}
      <Field id="mp-name" label="Name" maxLength={100} value={name} placeholder="e.g. My wedding fit"
             onChange={(e) => setName(e.target.value)} error={nameErr} />
      {!profile && (
        <div>
          <label className="field-label" htmlFor="mp-garment">Measurements for</label>
          <select id="mp-garment" className="select" value={garment} onChange={(e) => { setGarment(e.target.value); setValues({}); }}>
            {GARMENTS.map((g) => <option key={g.slug} value={g.slug}>{g.name}</option>)}
          </select>
          <p className="field-hint">Each garment asks for its own set. Numbers with the same name are shared between them.</p>
        </div>
      )}

      <div className="cluster" style={{ justifyContent: 'space-between' }}>
        <span className="t-meta">Measuring in {unit === 'in' ? 'inches' : 'centimetres'}</span>
        <UnitToggle unit={unit} onUnit={switchUnit} inline />
      </div>

      <div className="fit-fields">
        {points.map((p, i) => (
          <div key={p.id} className="fit-row">
            <span className="fit-row__n">{i + 1}</span>
            <label htmlFor={`mp-${p.id}`}>{p.label}{p.how && <span>{p.how}</span>}</label>
            <span className="fit-row__in">
              <input id={`mp-${p.id}`} type="text" inputMode="decimal" placeholder="—" value={values[p.id] ?? ''}
                     aria-invalid={invalid.includes(p)}
                     onChange={(e) => setValues((v) => ({ ...v, [p.id]: e.target.value }))} />
              <span className="fit-row__u">{unit}</span>
            </span>
          </div>
        ))}
      </div>
      {notNumber.length > 0 && (
        <p className="field-error">Enter a number in {notNumber.map((p) => p.label).join(', ')} — digits only, such as 40 or 40.5.</p>
      )}
      {outside.length > 0 && (
        <p className="field-error">{outside.map((p) => p.label).join(', ')} {outside.length === 1 ? 'looks' : 'look'} outside the usual range.</p>
      )}

      <div className="cluster" style={{ gap: '0.75rem' }}>
        <Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save measurements'}</Button>
        <Button type="button" variant="ghost" onClick={onCancel} disabled={busy}>Cancel</Button>
      </div>
    </form>
  );
}
