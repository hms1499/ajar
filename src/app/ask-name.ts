import type { Address } from 'viem'

export async function askName(name: string): Promise<{ wallet: Address } | { error: string }> {
  try {
    const res = await fetch('/api/name', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name }) })
    return await res.json()
  } catch {
    return { error: 'We could not look up that name. Check your connection, or paste the wallet address.' }
  }
}
