import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import Wordmark from '@/components/layout/Wordmark'
import { useMutation } from '@tanstack/react-query'
import { authService } from '@/services/auth.service'
import { getErrorMessage } from '@/lib/error'
import InputField from '@/components/ui/InputField'
import Alert from '@/components/ui/Alert'
import Spinner from '@/components/ui/Spinner'

export default function ResetPasswordPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const emailFromState = (location.state as { email?: string })?.email ?? ''

  const [otp, setOtp] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showNew, setShowNew] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [errors, setErrors] = useState<{ otp?: string; newPassword?: string; confirmPassword?: string }>({})
  const [done, setDone] = useState(false)

  const { mutate, isPending, error, isError } = useMutation({
    mutationFn: () => authService.resetPassword({ email: emailFromState, otp: otp.trim(), newPassword }),
    onSuccess: () => setDone(true),
  })

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    const errs: typeof errors = {}
    if (!otp.trim()) errs.otp = 'Reset code is required.'
    else if (!/^\d{6}$/.test(otp)) errs.otp = 'Enter the 6-digit code from your email.'
    // Not trimmed: sign-in sends the password exactly as typed, so a trimmed
    // reset made a password with a leading/trailing space impossible to use.
    const pwd = newPassword
    if (!pwd) errs.newPassword = 'New password is required.'
    else if (pwd.length < 8) errs.newPassword = 'Password must be at least 8 characters.'
    if (!confirmPassword.trim()) errs.confirmPassword = 'Please confirm your password.'
    else if (pwd !== confirmPassword) errs.confirmPassword = 'Passwords do not match.'
    setErrors(errs)
    if (Object.keys(errs).length > 0) return
    mutate()
  }

  const clearError = (field: keyof typeof errors) => setErrors((p) => ({ ...p, [field]: '' }))

  const eyeIcon = (visible: boolean) =>
    visible ? (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/>
        <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/>
        <line x1="1" y1="1" x2="23" y2="23"/>
      </svg>
    ) : (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
        <circle cx="12" cy="12" r="3"/>
      </svg>
    )

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: 'var(--color-background)', padding: '2rem 1rem' }}>
      <div style={{ width: '100%', maxWidth: '24rem' }}>

        <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
          <Wordmark size="lg" />
          <h1 style={{ fontFamily: 'var(--font-heading)', fontSize: '1.75rem', fontWeight: 400, color: 'var(--color-primary)', marginTop: '1.5rem' }}>
            Set new password
          </h1>
          <p style={{ fontSize: '0.9rem', color: 'var(--color-text-secondary)', marginTop: '0.375rem' }}>
            Enter the code sent to your email
          </p>
        </div>

        <div className="card">
          <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>

            {done ? (
              <div style={{ textAlign: 'center', padding: '1rem 0' }}>
                <div style={{ width: '3.5rem', height: '3.5rem', borderRadius: 'var(--radius-full)', backgroundColor: 'var(--color-success-bg)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.25rem' }}>
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--color-success)" strokeWidth="2.5"><polyline points="20 6 9 17 4 12"/></svg>
                </div>
                <p style={{ fontSize: '0.9375rem', fontWeight: 500, color: 'var(--color-text)' }}>Password reset successfully</p>
                <p style={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)', marginTop: '0.5rem' }}>
                  You can now sign in with your new password.
                </p>
                <button
                  className="btn btn-primary btn-full"
                  style={{ marginTop: '1.5rem' }}
                  onClick={() => navigate('/login')}
                >
                  Sign In
                </button>
              </div>
            ) : (
              <>
                {isError && <Alert type="error" message={getErrorMessage(error)} />}

                {!emailFromState && (
                  <Alert type="warning" message="Email not found. Please start from Forgot Password." />
                )}

                <form onSubmit={handleSubmit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                  <InputField
                    id="otp"
                    label="Reset Code"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={otp}
                    onChange={(e) => { setOtp(e.target.value.replace(/\D/g, '')); clearError('otp') }}
                    placeholder="6-digit code"
                    required
                    autoFocus
                    autoComplete="one-time-code"
                    hint="Check your inbox for the 6-digit code"
                    error={errors.otp}
                  />

                  <div style={{ position: 'relative' }}>
                    <InputField
                      id="newPassword"
                      label="New Password"
                      type={showNew ? 'text' : 'password'}
                      value={newPassword}
                      onChange={(e) => { setNewPassword(e.target.value); clearError('newPassword') }}
                      placeholder="Min. 8 characters"
                      required
                      autoComplete="new-password"
                      error={errors.newPassword}
                    />
                    <button
                      type="button"
                      onClick={() => setShowNew((v) => !v)}
                      style={{ position: 'absolute', right: '0.75rem', bottom: errors.newPassword ? '1.75rem' : '0.65rem', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-text-muted)', padding: 0, display: 'flex', alignItems: 'center' }}
                      aria-label={showNew ? 'Hide password' : 'Show password'}
                    >
                      {eyeIcon(showNew)}
                    </button>
                  </div>

                  <div style={{ position: 'relative' }}>
                    <InputField
                      id="confirmPassword"
                      label="Confirm Password"
                      type={showConfirm ? 'text' : 'password'}
                      value={confirmPassword}
                      onChange={(e) => { setConfirmPassword(e.target.value); clearError('confirmPassword') }}
                      placeholder="Re-enter new password"
                      required
                      autoComplete="new-password"
                      error={errors.confirmPassword}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirm((v) => !v)}
                      style={{ position: 'absolute', right: '0.75rem', bottom: errors.confirmPassword ? '1.75rem' : '0.65rem', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-text-muted)', padding: 0, display: 'flex', alignItems: 'center' }}
                      aria-label={showConfirm ? 'Hide password' : 'Show password'}
                    >
                      {eyeIcon(showConfirm)}
                    </button>
                  </div>

                  <button type="submit" className="btn btn-primary btn-full btn-lg" disabled={isPending || !emailFromState}>
                    {isPending ? <><Spinner size="sm" white /> Resetting…</> : 'Reset Password'}
                  </button>
                </form>
              </>
            )}

            <hr className="divider" />
            <p style={{ textAlign: 'center', fontSize: '0.9rem', color: 'var(--color-text-secondary)' }}>
              Back to{' '}
              <Link to="/login" style={{ color: 'var(--color-accent)', fontWeight: 500, textDecoration: 'none' }}>Sign in</Link>
            </p>
          </div>
        </div>

      </div>
    </div>
  )
}
