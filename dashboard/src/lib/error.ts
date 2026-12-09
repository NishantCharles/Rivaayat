export function getErrorMessage(error: unknown): string {
  const err = error as any
  const code: string | undefined = err?.code
  if (code === 'ERR_NETWORK') return 'Network error. Please check your internet connection.'
  if (code === 'ECONNABORTED') return 'Request timed out. Please try again.'
  const status: number = err?.response?.status ?? 0
  if (status === 429) return 'Too many attempts. Please try again in a few minutes.'
  if (status >= 500) return 'Something went wrong. Please try again.'
  const msg = err?.response?.data?.message
  if (Array.isArray(msg)) return msg[0] ?? 'Something went wrong. Please try again.'
  if (typeof msg === 'string' && msg.trim()) return msg
  return 'Something went wrong. Please try again.'
}
