import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import Wordmark from '@/components/layout/Wordmark'
import { useMutation } from '@tanstack/react-query'
import { authService } from '@/services/auth.service'
import { useAuthStore } from '@/store/auth.store'
import { getErrorMessage } from '@/lib/error'
import InputField from '@/components/ui/InputField'
import Spinner from '@/components/ui/Spinner'

export default function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const setAuth = useAuthStore((s) => s.setAuth)
  const from = (location.state as { from?: string })?.from ?? '/admin'

  const [form, setForm] = useState({ email: '', password: '' })
  const [showPassword, setShowPassword] = useState(false)
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({})

  function showLoginError(msg: string) {
    const lower = msg.toLowerCase()
    if (lower.includes('email') || lower.includes('not found') || lower.includes('no account')) {
      setErrors((prev) => ({ ...prev, email: msg }))
    } else {
      setErrors((prev) => ({ ...prev, password: msg }))
    }
  }

  const { mutate, isPending } = useMutation({
    mutationFn: () => authService.login({ email: form.email.trim(), password: form.password.trim() }),
    onSuccess: (data) => {
      // This app is the admin panel only. The API already refuses a customer
      // (`portal: 'admin'`); should one come back anyway, revoke the tokens it
      // was just issued and answer exactly as for a wrong password, so the page
      // does not reveal that the account exists.
      if (data.user.role !== 'admin' && data.user.role !== 'staff') {
        authService.logout(data.refreshToken).catch(() => { /* already invalid */ })
        showLoginError('Invalid email or password')
        return
      }
      setAuth(data.user, data.accessToken, data.refreshToken)
      navigate(from, { replace: true })
    },
    onError: (err) => showLoginError(getErrorMessage(err)),
  })

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    const errs: typeof errors = {}
    if (!form.email.trim()) errs.email = 'Email address is required.'
    else if (!/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(form.email.trim())) errs.email = 'Enter a valid email address.'
    if (!form.password.trim()) errs.password = 'Password is required.'
    setErrors(errs)
    if (Object.keys(errs).length > 0) return
    mutate()
  }

  const set = (field: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm((f) => ({ ...f, [field]: e.target.value }))
    setErrors((prev) => ({ ...prev, [field]: '' }))
  }

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: 'var(--color-background)', padding: '2rem 1rem' }}>
      <div style={{ width: '100%', maxWidth: '26rem' }}>

        <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
          <Wordmark size="lg" />
          <h1 style={{ fontFamily: 'var(--font-heading)', fontSize: '1.75rem', fontWeight: 400, color: 'var(--color-primary)', marginTop: '1.5rem' }}>
            Welcome back
          </h1>
          <p style={{ fontSize: '0.9rem', color: 'var(--color-text-secondary)', marginTop: '0.375rem' }}>
            Sign in to the admin panel
          </p>
        </div>

        <div className="card">
          <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>

            <form onSubmit={handleSubmit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              <InputField
                id="email"
                label="Email address"
                type="email"
                value={form.email}
                onChange={set('email')}
                placeholder="you@example.com"
                required
                autoComplete="email"
                autoFocus
                error={errors.email}
              />

              <div className="form-group">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <label htmlFor="password" className="label label-required">Password</label>
                  <Link to="/forgot-password" style={{ fontSize: '0.8125rem', color: 'var(--color-accent)', textDecoration: 'none' }}>
                    Forgot password?
                  </Link>
                </div>
                <div style={{ position: 'relative' }}>
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    className={`input${errors.password ? ' input-error' : ''}`}
                    value={form.password}
                    onChange={set('password')}
                    placeholder="Enter your password"
                    required
                    autoComplete="current-password"
                    aria-invalid={!!errors.password}
                    aria-describedby={errors.password ? 'password-error' : undefined}
                    style={{ paddingRight: '2.75rem' }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    style={{ position: 'absolute', right: '0.75rem', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-text-muted)', padding: '0.25rem', display: 'flex' }}
                  >
                    {showPassword
                      ? <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
                      : <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                    }
                  </button>
                </div>
                {errors.password && <p id="password-error" className="field-error">{errors.password}</p>}
              </div>

              <button type="submit" className="btn btn-primary btn-full btn-lg" disabled={isPending}>
                {isPending ? <><Spinner size="sm" white /> Signing in…</> : 'Sign In'}
              </button>
            </form>
          </div>
        </div>

      </div>
    </div>
  )
}
