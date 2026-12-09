import { useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { AuthShell } from '@/components/account/AuthShell';
import { Field } from '@/components/account/Field';
import { PreviewNotice } from '@/components/account/RequireAuth';
import { Button } from '@/components/primitives/Button';
import { Notice } from '@/components/primitives/States';
import { useAuth } from '@/store/auth';
import { API_ENABLED } from '@/lib/config';
import { emailError, safeNext } from '@/lib/validation';
import { login } from '@/api/account';
import { errorText } from '@/api/client';

export function LoginPage() {
  const [params] = useSearchParams();
  const next = safeNext(params.get('next'));
  const user = useAuth((s) => s.user);
  const navigate = useNavigate();

  const [email, setEmail] = useState(params.get('email') ?? '');
  const [password, setPassword] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (!API_ENABLED) return <PreviewNotice />;
  if (user && !busy) return <Navigate to={next} replace />;

  const emailErr = submitted ? emailError(email) : '';
  const passwordErr = submitted && !password ? 'Enter your password.' : '';

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    setError('');
    if (emailError(email) || !password) return;
    setBusy(true);
    try {
      await login(email, password);
      navigate(next, { replace: true });
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  };

  const withNext = (path: string) => (next !== '/account' ? `${path}?next=${encodeURIComponent(next)}` : path);

  return (
    <AuthShell eyebrow="Your account" title="Sign in"
               intro="Orders, saved measurements and addresses, all in one place."
               foot={<>New to Rivaayat? <Link className="link" to={withNext('/account/register')}>Create an account</Link></>}>
      <form className="stack-md" onSubmit={submit} noValidate>
        {error && <Notice tone="error">{error}</Notice>}
        <Field id="login-email" label="Email" type="email" autoComplete="email" inputMode="email" required
               value={email} onChange={(e) => setEmail(e.target.value)} error={emailErr} />
        <Field id="login-password" label="Password" type="password" autoComplete="current-password" required
               value={password} onChange={(e) => setPassword(e.target.value)} error={passwordErr} maxLength={64} />
        <div className="cluster" style={{ justifyContent: 'flex-end' }}>
          <Link className="t-sm link" to={`/account/forgot${email.trim() ? `?email=${encodeURIComponent(email.trim())}` : ''}`}>
            Forgotten your password?
          </Link>
        </div>
        <Button type="submit" block disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</Button>
      </form>
    </AuthShell>
  );
}
