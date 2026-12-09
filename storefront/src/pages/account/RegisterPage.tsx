import { useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { AuthShell } from '@/components/account/AuthShell';
import { Field } from '@/components/account/Field';
import { PreviewNotice } from '@/components/account/RequireAuth';
import { Button } from '@/components/primitives/Button';
import { Notice } from '@/components/primitives/States';
import { useAuth } from '@/store/auth';
import { API_ENABLED } from '@/lib/config';
import { ACCOUNT_NAME_MAX, PASSWORD_HINT, emailError, nameError, normalisePhone, passwordError, phoneError, safeNext } from '@/lib/validation';
import { register } from '@/api/account';
import { errorText } from '@/api/client';

export function RegisterPage() {
  const [params] = useSearchParams();
  const next = safeNext(params.get('next'));
  const user = useAuth((s) => s.user);
  const navigate = useNavigate();

  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', confirm: '' });
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (!API_ENABLED) return <PreviewNotice />;
  if (user && !busy) return <Navigate to={next} replace />;

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const errors = {
    name: nameError(form.name, ACCOUNT_NAME_MAX),
    email: emailError(form.email),
    phone: phoneError(form.phone),
    password: passwordError(form.password),
    confirm: form.confirm !== form.password ? 'The two passwords do not match.' : '',
  };
  const show = (k: keyof typeof errors) => (submitted ? errors[k] : '');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    setError('');
    if (Object.values(errors).some(Boolean)) return;
    setBusy(true);
    try {
      await register({ name: form.name, email: form.email, password: form.password, phone: normalisePhone(form.phone) || undefined });
      navigate(next, { replace: true });
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  };

  const signInLink = next !== '/account' ? `/account/login?next=${encodeURIComponent(next)}` : '/account/login';

  return (
    <AuthShell eyebrow="Your account" title="Create an account"
               intro="Save your measurements once and use them for every piece."
               foot={<>Already have an account? <Link className="link" to={signInLink}>Sign in</Link></>}>
      <form className="stack-md" onSubmit={submit} noValidate>
        {error && <Notice tone="error">{error}</Notice>}
        <Field id="reg-name" label="Full name" autoComplete="name" required maxLength={ACCOUNT_NAME_MAX}
               value={form.name} onChange={set('name')} error={show('name')} />
        <Field id="reg-email" label="Email" type="email" autoComplete="email" inputMode="email" required maxLength={191}
               value={form.email} onChange={set('email')} error={show('email')} />
        <Field id="reg-phone" label="Mobile number" optional type="tel" autoComplete="tel" inputMode="tel" maxLength={20}
               value={form.phone} onChange={set('phone')} error={show('phone')}
               hint="For delivery updates. Indian mobile numbers only for now." />
        <Field id="reg-password" label="Password" type="password" autoComplete="new-password" required maxLength={64}
               value={form.password} onChange={set('password')} error={show('password')} hint={PASSWORD_HINT} />
        <Field id="reg-confirm" label="Confirm password" type="password" autoComplete="new-password" required maxLength={64}
               value={form.confirm} onChange={set('confirm')} error={show('confirm')} />
        <Button type="submit" block disabled={busy}>{busy ? 'Creating your account…' : 'Create account'}</Button>
        <p className="t-meta" style={{ textAlign: 'center' }}>
          By creating an account you agree to our <Link className="link" to="/terms">terms</Link> and <Link className="link" to="/privacy">privacy policy</Link>.
        </p>
      </form>
    </AuthShell>
  );
}
