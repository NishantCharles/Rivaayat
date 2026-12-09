import { Link } from 'react-router-dom'

export default function NotFoundPage() {
  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: 'var(--color-background)', padding: '2rem 1rem' }}>
      <div style={{ textAlign: 'center', maxWidth: '32rem' }}>
        <p style={{ fontFamily: 'var(--font-heading)', fontSize: '7rem', fontWeight: 400, color: 'var(--color-primary)', lineHeight: 1, marginBottom: '1rem', opacity: 0.12 }}>
          404
        </p>
        <h1 style={{ fontFamily: 'var(--font-heading)', fontSize: '2rem', fontWeight: 400, color: 'var(--color-primary)', marginBottom: '0.75rem', marginTop: '-3rem' }}>
          Page not found
        </h1>
        <p style={{ color: 'var(--color-text-secondary)', fontSize: '1rem', lineHeight: 1.6, marginBottom: '2rem' }}>
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap' }}>
          <Link to="/admin" className="btn btn-primary btn-lg">
            Back to Dashboard
          </Link>
        </div>
      </div>
    </div>
  )
}
