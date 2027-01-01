const LIMIT = 60 // one wallet is six requests, so ten wallets
const WINDOW = 60_000

// shortcut: counts live in one server instance, so several instances allow more. Move to the database when it exists.
// Keys are kept in the order they were last used.
export const recent = new Map<string, number[]>()

// shortcut: this header is only trustworthy behind a proxy that sets it, as Vercel does. Set it in the proxy when self-hosting.
export const callerOf = (request: Request) => request.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? 'unknown'
export const TOO_MANY = 'Too many checks. Try again in a minute.'

export function allow(key: string, now = Date.now(), limit = LIMIT): boolean {
  for (const [old, times] of recent) {
    if (times.at(-1)! > now - WINDOW) break
    recent.delete(old)
  }
  const times = (recent.get(key) ?? []).filter(t => t > now - WINDOW)
  if (times.length >= limit) return false
  recent.delete(key)
  recent.set(key, [...times, now])
  return true
}
