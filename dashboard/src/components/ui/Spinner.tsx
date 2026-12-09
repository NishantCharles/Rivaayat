interface Props {
  size?: 'sm' | 'md' | 'lg'
  white?: boolean
  className?: string
}

export default function Spinner({ size = 'md', white = false, className = '' }: Props) {
  const sizeClass = size === 'sm' ? 'spinner-sm' : size === 'lg' ? 'spinner-lg' : ''
  const colorClass = white ? 'spinner-white' : ''
  return <span className={`spinner ${sizeClass} ${colorClass} ${className}`} />
}
