import { useState } from 'react';
import { Field } from '@/components/account/Field';
import { StateField } from '@/components/account/StateField';
import { indianPinError, indianStateError, isIndia } from '@/lib/validation';
import { Button } from '@/components/primitives/Button';
import { LoadError, Notice, Spinner } from '@/components/primitives/States';
import { useQuery, setQueryData } from '@/lib/useQuery';
import {
  createAddress, deleteAddress, listAddresses, setDefaultAddress, updateAddress,
  type Address, type AddressInput,
} from '@/api/account';
import { errorText } from '@/api/client';

const KEY = 'me:addresses';
const LABELS = ['Home', 'Work', 'Other'];
/* The column defaults to lower-case 'home'; show it as the option it means. */
const canonLabel = (l: string) => LABELS.find((x) => x.toLowerCase() === l.trim().toLowerCase()) ?? l;

/* The API keeps one default per customer and flips the others off inside a
   transaction, so after any change that can move the default the list is
   re-read rather than patched locally — a local guess could show two. */
export function AddressesPage() {
  const q = useQuery(KEY, listAddresses);
  const [editing, setEditing] = useState<Address | 'new' | null>(null);
  const [msg, setMsg] = useState('');

  const done = async (text: string) => {
    setEditing(null);
    setMsg(text);
    const next = await listAddresses().catch(() => null);
    if (next) setQueryData<Address[]>(KEY, () => next);
    else q.reload();
  };

  return (
    <div className="stack-lg">
      <div className="account-section-head">
        <h2 className="t-h3">Address book</h2>
        {editing === null && q.data && q.data.length > 0 && (
          <Button size="sm" variant="secondary" onClick={() => { setEditing('new'); setMsg(''); }}>Add an address</Button>
        )}
      </div>

      {msg && <Notice tone="success">{msg}</Notice>}

      {editing !== null ? (
        <AddressForm address={editing === 'new' ? null : editing} isFirst={(q.data?.length ?? 0) === 0}
                     onCancel={() => setEditing(null)} onSaved={done} />
      ) : q.loading ? <Spinner label="Loading addresses" />
        : q.error ? <LoadError error={q.error} onRetry={q.reload} title="Your addresses did not load" />
        : q.data!.length === 0 ? (
          <div className="account-empty stack-md">
            <p className="t-lead">No addresses saved yet.</p>
            <p className="t-sm" style={{ color: 'var(--color-ink-soft)' }}>Add one now and checkout will offer it next time.</p>
            <div><Button onClick={() => { setEditing('new'); setMsg(''); }}>Add an address</Button></div>
          </div>
        ) : (
          <ul className="account-grid">
            {q.data!.map((a) => (
              <AddressCard key={a.id} address={a} onEdit={() => { setEditing(a); setMsg(''); }} onChanged={done} />
            ))}
          </ul>
        )}
    </div>
  );
}

function AddressCard({ address: a, onEdit, onChanged }: { address: Address; onEdit: () => void; onChanged: (msg: string) => void }) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const act = async (fn: () => Promise<unknown>, msg: string) => {
    setBusy(true);
    setError('');
    try {
      await fn();
      onChanged(msg);
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
      setConfirming(false);
    }
  };

  return (
    <li className="card card-bordered card-pad stack-sm account-address" data-default={a.isDefault || undefined}>
      <div className="cluster" style={{ justifyContent: 'space-between' }}>
        <p className="eyebrow" style={{ color: 'var(--color-ink)', textTransform: 'capitalize' }}>{a.label}</p>
        {a.isDefault && <span className="badge badge-quiet">Default</span>}
      </div>
      <address className="t-sm" style={{ fontStyle: 'normal', lineHeight: 1.6 }}>
        {a.line1}<br />
        {a.line2 && <>{a.line2}<br /></>}
        {a.city}, {a.state} {a.postalCode}<br />
        {a.country}
      </address>
      {error && <p className="field-error">{error}</p>}
      {confirming ? (
        <div className="cluster" style={{ gap: '0.75rem' }}>
          <span className="t-sm">Delete this address?</span>
          <button className="t-sm link" disabled={busy} onClick={() => act(() => deleteAddress(a.id), 'Address deleted.')}>Delete</button>
          <button className="t-sm link-quiet" disabled={busy} onClick={() => setConfirming(false)}>Keep it</button>
        </div>
      ) : (
        <div className="cluster" style={{ gap: '1rem' }}>
          <button className="t-sm link" onClick={onEdit} disabled={busy}>Edit</button>
          {!a.isDefault && (
            <button className="t-sm link" disabled={busy} onClick={() => act(() => setDefaultAddress(a.id), 'Default address updated.')}>Make default</button>
          )}
          <button className="t-sm link" onClick={() => setConfirming(true)} disabled={busy}>Delete</button>
        </div>
      )}
    </li>
  );
}

type Form = Omit<AddressInput, 'line2'> & { line2: string };
const EMPTY: Form = { label: 'Home', line1: '', line2: '', city: '', state: '', postalCode: '', country: 'India', isDefault: false };

/* Also used by checkout, which needs the saved address back to select it. */
export function AddressForm({ address, isFirst, onCancel, onSaved, title }: {
  address: Address | null;
  isFirst: boolean;
  onCancel: () => void;
  onSaved: (msg: string, saved: Address) => void;
  title?: string;
}) {
  const [f, setF] = useState<Form>(() => address
    ? { label: canonLabel(address.label), line1: address.line1, line2: address.line2 ?? '', city: address.city, state: address.state,
        postalCode: address.postalCode, country: address.country, isDefault: address.isDefault }
    /* The first address is the default — there is nothing else it could be. */
    : { ...EMPTY, isDefault: isFirst });
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setF((s) => ({ ...s, [k]: e.target.value }));

  const india = isIndia(f.country);
  const errors = {
    line1: f.line1.trim() ? '' : 'Enter the house or flat number and street.',
    city: f.city.trim() ? '' : 'Enter the city.',
    // India: a state from the list and a PIN inside it, as the API requires.
    state: india ? indianStateError(f.state) : f.state.trim() ? '' : 'Enter the state.',
    postalCode: india ? indianPinError(f.postalCode, f.state)
      : f.postalCode.trim() ? '' : 'Enter the postcode.',
    country: f.country.trim() ? '' : 'Enter the country.',
    label: f.label.trim() ? '' : 'Give it a name.',
  };
  const show = (k: keyof typeof errors) => (submitted ? errors[k] : '');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    setError('');
    if (Object.values(errors).some(Boolean)) return;
    setBusy(true);
    const body: AddressInput = {
      label: f.label.trim(), line1: f.line1.trim(), line2: f.line2.trim() || null, city: f.city.trim(),
      state: f.state.trim(), postalCode: f.postalCode.trim(), country: f.country.trim(), isDefault: f.isDefault,
    };
    try {
      const saved = address ? await updateAddress(address.id, body) : await createAddress(body);
      onSaved(address ? 'Address updated.' : 'Address added.', saved);
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  };

  const customLabel = !LABELS.includes(f.label);

  return (
    <form className="stack-md account-form" onSubmit={submit} noValidate>
      <h3 className="t-h4">{title ?? (address ? 'Edit address' : 'New address')}</h3>
      {error && <Notice tone="error">{error}</Notice>}

      <div>
        <label className="field-label" htmlFor="ad-label-select">Save as</label>
        <select id="ad-label-select" className="select" value={customLabel ? 'Other' : f.label}
                onChange={(e) => setF((s) => ({ ...s, label: e.target.value }))}>
          {LABELS.map((l) => <option key={l}>{l}</option>)}
        </select>
      </div>
      {(f.label === 'Other' || customLabel) && (
        <Field id="ad-label" label="Name for this address" maxLength={50} value={f.label === 'Other' ? '' : f.label}
               placeholder="e.g. Parents' home" onChange={(e) => setF((s) => ({ ...s, label: e.target.value || 'Other' }))}
               error={show('label')} />
      )}

      <Field id="ad-line1" label="Address line 1" autoComplete="address-line1" maxLength={255}
             value={f.line1} onChange={set('line1')} error={show('line1')} placeholder="House / flat number, street" />
      <Field id="ad-line2" label="Address line 2" optional autoComplete="address-line2" maxLength={255}
             value={f.line2} onChange={set('line2')} placeholder="Area, landmark" />
      <div className="form-row">
        <Field id="ad-city" label="City" autoComplete="address-level2" maxLength={100}
               value={f.city} onChange={set('city')} error={show('city')} />
        {india
          ? <StateField id="ad-state" value={f.state} onChange={(state) => setF((s) => ({ ...s, state }))} error={show('state')} />
          : <Field id="ad-state" label="State" autoComplete="address-level1" maxLength={100}
                   value={f.state} onChange={set('state')} error={show('state')} />}
      </div>
      <div className="form-row">
        <Field id="ad-postal" label={india ? 'PIN code' : 'Postcode'} autoComplete="postal-code" maxLength={20}
               inputMode={india ? 'numeric' : 'text'} value={f.postalCode} onChange={set('postalCode')} error={show('postalCode')} />
        <Field id="ad-country" label="Country" autoComplete="country-name" maxLength={100}
               value={f.country} onChange={set('country')} error={show('country')} />
      </div>

      {!(address?.isDefault) && (
        <label className="cluster t-sm" style={{ gap: '0.65rem', cursor: 'pointer' }}>
          <input type="checkbox" className="checkbox" checked={f.isDefault}
                 onChange={(e) => setF((s) => ({ ...s, isDefault: e.target.checked }))} />
          Use as my default address
        </label>
      )}

      <div className="cluster" style={{ gap: '0.75rem' }}>
        <Button type="submit" disabled={busy}>{busy ? 'Saving…' : address ? 'Save changes' : 'Save address'}</Button>
        <Button type="button" variant="ghost" onClick={onCancel} disabled={busy}>Cancel</Button>
      </div>
    </form>
  );
}
