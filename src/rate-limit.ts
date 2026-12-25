const LIMIT = 40 // one wallet is four requests, so ten wallets
const WINDOW = 60_000

// shortcut: counts live in one server instance, so several instances allow more. Move to the database when it exists.
// Keys are kept in the order they were last used.
export const recent = new Map<string, number[]>()

export function allow(key: string, now = Date.now()): boolean {
  for (const [old, times] of recent) {
    if (times.at(-1)! > now - WINDOW) break
    recent.delete(old)
  }
  const times = (recent.get(key) ?? []).filter(t => t > now - WINDOW)
  if (times.length >= LIMIT) return false
  recent.delete(key)
  recent.set(key, [...times, now])
  return true
}
