import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Field } from '@/components/account/Field';
import { Button } from '@/components/primitives/Button';
import { Notice } from '@/components/primitives/States';
import { useAuth } from '@/store/auth';
import { formatDate } from '@/lib/utils';
import { ACCOUNT_NAME_MAX, nameError, normalisePhone, passwordError, phoneError, PASSWORD_HINT } from '@/lib/validation';
import { changePassword, updateMe } from '@/api/account';
import { errorText } from '@/api/client';

export function ProfilePage() {
  const user = useAuth((s) => s.user)!;
  const [editing, setEditing] = useState(false);
  const [msg, setMsg] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);

  return (
    <div className="stack-lg">
      <div className="account-section-head">
        <h2 className="t-h3">Profile</h2>
        {!editing && <Button size="sm" variant="secondary" onClick={() => { setEditing(true); setMsg(''); }}>Edit</Button>}
      </div>

      {msg && <Notice tone="success">{msg}</Notice>}

      {editing ? (
        <ProfileForm onDone={(saved) => { setEditing(false); if (saved) setMsg('Your details are saved.'); }} />
      ) : (
        <dl className="account-details">
          <div><dt className="eyebrow">Name</dt><dd>{user.name}</dd></div>
          <div><dt className="eyebrow">Email</dt><dd>{user.email}</dd></div>
          <div><dt className="eyebrow">Mobile</dt><dd>{user.phone || <span style={{ color: 'var(--color-ink-muted)' }}>Not added</span>}</dd></div>
          {user.createdAt && <div><dt className="eyebrow">Member since</dt><dd>{formatDate(user.createdAt)}</dd></div>}
        </dl>
      )}

      <div className="stack-md" style={{ borderTop: '1px solid var(--color-line)', paddingTop: '2rem' }}>
        <div className="account-section-head">
          <h2 className="t-h3">Password</h2>
          {!changingPassword && <Button size="sm" variant="secondary" onClick={() => { setChangingPassword(true); setMsg(''); }}>Change</Button>}
        </div>
        {changingPassword
          ? <PasswordForm onDone={(message) => { setChangingPassword(false); if (message) setMsg(message); }} />
          : <p className="t-sm" style={{ color: 'var(--color-ink-soft)' }}>Changing it signs you out on every other device.</p>}
      </div>

      <div className="account-cards">
        <Link to="/account/measurements" className="card card-bordered card-pad account-card">
          <p className="eyebrow">Made to measure</p>
          <p className="t-h4">Saved measurements</p>
          <p className="t-sm" style={{ color: 'var(--color-ink-soft)' }}>Keep your numbers once and use them for every piece.</p>
        </Link>
        <Link to="/account/addresses" className="card card-bordered card-pad account-card">
          <p className="eyebrow">Delivery</p>
          <p className="t-h4">Address book</p>
          <p className="t-sm" style={{ color: 'var(--color-ink-soft)' }}>Where your pieces should go, with one set as the default.</p>
        </Link>
      </div>
    </div>
  );
}

function PasswordForm({ onDone }: { onDone: (message: string) => void }) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const errors = {
    current: current ? '' : 'Enter your current password.',
    next: passwordError(next) || (next && next === current ? 'Choose a password different from your current one.' : ''),
    confirm: confirm === next ? '' : 'The two passwords do not match.',
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    /* Cleared before the client checks, or the last attempt's server message
       stays on screen beside this attempt's field errors. */
    setError('');
    if (errors.current || errors.next || errors.confirm) return;
    setBusy(true);
    try {
      onDone(await changePassword(current, next));
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  };

  return (
    <form className="stack-md account-form" onSubmit={submit} noValidate>
      {error && <Notice tone="error">{error}</Notice>}
      <Field id="pw-current" label="Current password" type="password" autoComplete="current-password" maxLength={64}
             value={current} onChange={(e) => setCurrent(e.target.value)} error={submitted ? errors.current : ''} />
      <Field id="pw-new" label="New password" type="password" autoComplete="new-password" maxLength={64}
             value={next} onChange={(e) => setNext(e.target.value)} error={submitted ? errors.next : ''} hint={PASSWORD_HINT} />
      <Field id="pw-confirm" label="Confirm new password" type="password" autoComplete="new-password" maxLength={64}
             value={confirm} onChange={(e) => setConfirm(e.target.value)} error={submitted ? errors.confirm : ''} />
      <div className="cluster" style={{ gap: '0.75rem' }}>
        <Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Change password'}</Button>
        <Button type="button" variant="ghost" onClick={() => onDone('')} disabled={busy}>Cancel</Button>
      </div>
    </form>
  );
}

function ProfileForm({ onDone }: { onDone: (saved: boolean) => void }) {
  const user = useAuth((s) => s.user)!;
  const [name, setName] = useState(user.name);
  const [phone, setPhone] = useState(user.phone ?? '');
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  /* The phone is only checked, and only sent, when it changed — a number on
     file from before these rules must not block a change of name. */
  const phoneChanged = normalisePhone(phone) !== normalisePhone(user.phone ?? '');
  const errors = { name: nameError(name, ACCOUNT_NAME_MAX), phone: phoneChanged ? phoneError(phone) : '' };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    setError('');
    if (errors.name || errors.phone) return;
    setBusy(true);
    try {
      /* null, not '', to clear: phone is unique, and every cleared number
         stored as '' would collide with the next. */
      await updateMe(phoneChanged ? { name: name.trim(), phone: normalisePhone(phone) || null } : { name: name.trim() });
      onDone(true);
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  };

  return (
    <form className="stack-md account-form" onSubmit={submit} noValidate>
      {error && <Notice tone="error">{error}</Notice>}
      <Field id="pf-name" label="Full name" autoComplete="name" maxLength={ACCOUNT_NAME_MAX}
             value={name} onChange={(e) => setName(e.target.value)} error={submitted ? errors.name : ''} />
      <Field id="pf-phone" label="Mobile number" optional type="tel" autoComplete="tel" inputMode="tel" maxLength={20}
             value={phone} onChange={(e) => setPhone(e.target.value)} error={submitted ? errors.phone : ''} />
      <Field id="pf-email" label="Email" value={user.email} readOnly disabled
             hint="Your email is your sign-in. To change it, contact the atelier." />
      <div className="cluster" style={{ gap: '0.75rem' }}>
        <Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</Button>
        <Button type="button" variant="ghost" onClick={() => onDone(false)} disabled={busy}>Cancel</Button>
      </div>
    </form>
  );
}
