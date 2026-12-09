import { useState, useEffect, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Wordmark from '@/components/layout/Wordmark'
import { useMutation } from '@tanstack/react-query'
import { authService } from '@/services/auth.service'
import { getErrorMessage } from '@/lib/error'
import InputField from '@/components/ui/InputField'
import Alert from '@/components/ui/Alert'
import Spinner from '@/components/ui/Spinner'

export default function ForgotPasswordPage() {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [emailError, setEmailError] = useState('')
  const [resendCountdown, setResendCountdown] = useState(0)
  const [resendTick, setResendTick] = useState(0)

  // Countdown timer — restarts every time an OTP is sent
  useEffect(() => {
    if (resendTick === 0) return
    const interval = setInterval(() => {
      setResendCountdown((c) => {
        if (c <= 1) { clearInterval(interval); return 0 }
        return c - 1
      })
    }, 1000)
    return () => clearInterval(interval)
  }, [resendTick])

  const { mutate, isPending, error, isError } = useMutation({
    mutationFn: () => authService.forgotPassword(email.trim()),
    onSuccess: () => {
      setSent(true)
      setResendCountdown(60)
      setResendTick((t) => t + 1)
    },
  })

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!email.trim()) { setEmailError('Email address is required.'); return }
    if (!/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(email.trim())) { setEmailError('Enter a valid email address.'); return }
    setEmailError('')
    mutate()
  }

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: 'var(--color-background)', padding: '2rem 1rem' }}>
      <div style={{ width: '100%', maxWidth: '24rem' }}>

        <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
          <Wordmark size="lg" />
          <h1 style={{ fontFamily: 'var(--font-heading)', fontSize: '1.75rem', fontWeight: 400, color: 'var(--color-primary)', marginTop: '1.5rem' }}>
            Reset your password
          </h1>
          <p style={{ fontSize: '0.9rem', color: 'var(--color-text-secondary)', marginTop: '0.375rem' }}>
            Enter your email and we'll send you a reset code
          </p>
        </div>

        <div className="card">
          <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>

            {sent ? (
              <div style={{ textAlign: 'center', padding: '1rem 0' }}>
                <div style={{ width: '3.5rem', height: '3.5rem', borderRadius: 'var(--radius-full)', backgroundColor: 'var(--color-success-bg)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.25rem' }}>
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--color-success)" strokeWidth="2.5"><polyline points="20 6 9 17 4 12"/></svg>
                </div>
                <p style={{ fontSize: '0.9375rem', fontWeight: 500, color: 'var(--color-text)' }}>OTP sent to your email</p>
                <p style={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)', marginTop: '0.5rem' }}>
                  Check your inbox for the 6-digit code. It expires in 10 minutes.
                </p>
                {isError && <Alert type="error" message={getErrorMessage(error)} />}
                <button
                  className="btn btn-primary btn-full"
                  style={{ marginTop: '1.5rem' }}
                  onClick={() => navigate('/reset-password', { state: { email } })}
                >
                  Enter Reset Code
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  style={{ marginTop: '0.75rem', width: '100%' }}
                  disabled={resendCountdown > 0 || isPending}
                  onClick={() => mutate()}
                >
                  {isPending
                    ? <><Spinner size="sm" /> Sending…</>
                    : resendCountdown > 0
                      ? `Resend code in ${resendCountdown}s`
                      : 'Resend code'}
                </button>
              </div>
            ) : (
              <>
                {isError && <Alert type="error" message={getErrorMessage(error)} />}

                <form onSubmit={handleSubmit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                  <InputField
                    id="email"
                    label="Email address"
                    type="email"
                    value={email}
                    onChange={(e) => { setEmail(e.target.value); setEmailError('') }}
                    placeholder="you@example.com"
                    required
                    autoFocus
                    autoComplete="email"
                    error={emailError}
                  />
                  <button type="submit" className="btn btn-primary btn-full btn-lg" disabled={isPending}>
                    {isPending ? <><Spinner size="sm" white /> Sending…</> : 'Send Reset Code'}
                  </button>
                </form>
              </>
            )}

            <hr className="divider" />
            <p style={{ textAlign: 'center', fontSize: '0.9rem', color: 'var(--color-text-secondary)' }}>
              Remember your password?{' '}
              <Link to="/login" style={{ color: 'var(--color-accent)', fontWeight: 500, textDecoration: 'none' }}>Sign in</Link>
            </p>
          </div>
        </div>

      </div>
    </div>
  )
}
