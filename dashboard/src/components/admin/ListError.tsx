import { getErrorMessage } from '@/lib/error'
import { btnType } from '@/lib/ui'

/**
 * Shown in place of a list when its request failed.
 *
 * Without it a failed read (a timeout, a 403 for a staff member without the
 * permission) fell through to the empty state — "No vouchers yet" — which told
 * the admin something false about their data.
 */
export default function ListError({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  return (
    <div role="alert" style={{ padding: '2rem', textAlign: 'center' }}>
      <p style={{ margin: '0 0 0.75rem', color: 'var(--color-error)', fontSize: '0.9375rem' }}>
        This did not load: {getErrorMessage(error)}
      </p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          style={{ background: 'transparent', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)', padding: '0.5rem 1rem', cursor: 'pointer', fontFamily: 'var(--font-body)', color: 'var(--color-text)', minHeight: '2.75rem', ...btnType }}
        >
          Try again
        </button>
      )}
    </div>
  )
}
