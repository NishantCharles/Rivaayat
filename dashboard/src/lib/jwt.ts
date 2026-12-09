/**
 * Reads the `exp` claim out of a JWT **without verifying the signature**.
 *
 * This is only ever used to decide whether the browser should bother talking to
 * the API at all. The server still validates every token; a tampered token
 * would simply be rejected there.
 */
function readExpiry(token: string): number | null {
  const parts = token.split('.')
  if (parts.length !== 3) return null

  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/')
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=')
    const bytes = Uint8Array.from(atob(padded), (c) => c.charCodeAt(0))
    const payload = JSON.parse(new TextDecoder().decode(bytes)) as { exp?: number }
    return typeof payload.exp === 'number' ? payload.exp : null
  } catch {
    return null
  }
}

/**
 * True when a token is missing, unreadable, or past its `exp`.
 *
 * A token that cannot be parsed counts as expired: the API issues JWTs, so
 * anything else in storage is stale or bogus and would be rejected anyway.
 * `skewSeconds` retires the token slightly early so a request cannot leave the
 * browser with a token that expires in flight.
 */
export function isTokenExpired(token: string | null | undefined, skewSeconds = 30): boolean {
  if (!token) return true
  const exp = readExpiry(token)
  if (exp === null) return true
  return Date.now() >= (exp - skewSeconds) * 1000
}
