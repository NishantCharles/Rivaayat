interface Props {
  type: 'success' | 'error' | 'warning' | 'info'
  message: string
  className?: string
}

const icons = {
  success: '✓',
  error:   '✕',
  warning: '⚠',
  info:    'ℹ',
}

export default function Alert({ type, message, className = '' }: Props) {
  return (
    <div className={`alert alert-${type} ${className}`} role="alert">
      <span style={{ fontWeight: 600, flexShrink: 0 }}>{icons[type]}</span>
      <span>{message}</span>
    </div>
  )
}
