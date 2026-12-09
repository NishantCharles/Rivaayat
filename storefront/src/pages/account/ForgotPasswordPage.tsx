import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AuthShell } from '@/components/account/AuthShell';
import { Field } from '@/components/account/Field';
import { PreviewNotice } from '@/components/account/RequireAuth';
import { Button } from '@/components/primitives/Button';
import { Notice } from '@/components/primitives/States';
import { API_ENABLED } from '@/lib/config';
import { PASSWORD_HINT, emailError, passwordError } from '@/lib/validation';
import { requestPasswordReset, resetPassword } from '@/api/account';
import { errorText } from '@/api/client';

/* Two steps: ask for a code, then use it. The API answers step one the same
   way whether or not the email has an account, so this page never says which
   — it cannot, and must not appear to. The code lasts ten minutes, and a new
   request cancels the previous code. */
export function ForgotPasswordPage() {
  const [params] = useSearchParams();
  const [step, setStep] = useState<'request' | 'reset' | 'done'>('request');
  const [email, setEmail] = useState(params.get('email') ?? '');
  const [otp, setOtp] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  if (!API_ENABLED) return <PreviewNotice />;

  const request = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setSubmitted(true);
    setError('');
    if (emailError(email)) return;
    setBusy(true);
    try {
      await requestPasswordReset(email);
      setInfo(`If ${email.trim()} has an account, a six-digit code is on its way. It is valid for ten minutes.`);
      setStep('reset');
      setSubmitted(false);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const errors = {
    otp: /^\d{6}$/.test(otp.trim()) ? '' : 'Enter the six-digit code from the email.',
    password: passwordError(password),
    confirm: confirm !== password ? 'The two passwords do not match.' : '',
  };

  const reset = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    setError('');
    if (Object.values(errors).some(Boolean)) return;
    setBusy(true);
    try {
      await resetPassword(email, otp, password);
      setStep('done');
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  if (step === 'done') {
    return (
      <AuthShell eyebrow="Your account" title="Password changed">
        <div className="stack-md">
          <Notice tone="success">Your password has been reset. For your security, every device that was signed in has been signed out.</Notice>
          <Link to={`/account/login?email=${encodeURIComponent(email.trim())}`} className="btn btn-primary btn-block">Sign in</Link>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell eyebrow="Your account" title="Reset your password"
               intro={step === 'request' ? 'Enter the email you signed up with and we will send you a code.' : undefined}
               foot={<>Remembered it? <Link className="link" to="/account/login">Sign in</Link></>}>
      {step === 'request' ? (
        <form className="stack-md" onSubmit={request} noValidate>
          {error && <Notice tone="error">{error}</Notice>}
          <Field id="fp-email" label="Email" type="email" autoComplete="email" inputMode="email" required
                 value={email} onChange={(e) => setEmail(e.target.value)} error={submitted ? emailError(email) : ''} />
          <Button type="submit" block disabled={busy}>{busy ? 'Sending…' : 'Send code'}</Button>
        </form>
      ) : (
        <form className="stack-md" onSubmit={reset} noValidate>
          {info && <Notice tone="info">{info}</Notice>}
          {error && <Notice tone="error">{error}</Notice>}
          <Field id="fp-otp" label="Six-digit code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required
                 value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))} error={submitted ? errors.otp : ''} />
          <Field id="fp-password" label="New password" type="password" autoComplete="new-password" required maxLength={64}
                 value={password} onChange={(e) => setPassword(e.target.value)} error={submitted ? errors.password : ''} hint={PASSWORD_HINT} />
          <Field id="fp-confirm" label="Confirm new password" type="password" autoComplete="new-password" required maxLength={64}
                 value={confirm} onChange={(e) => setConfirm(e.target.value)} error={submitted ? errors.confirm : ''} />
          <Button type="submit" block disabled={busy}>{busy ? 'Saving…' : 'Set new password'}</Button>
          <p className="t-sm" style={{ textAlign: 'center' }}>
            No email? Check spam, or <button type="button" className="link" disabled={busy} onClick={() => void request()}>send a new code</button>.
          </p>
        </form>
      )}
    </AuthShell>
  );
}
