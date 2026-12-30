'use client'
import { useRef, useState } from 'react'
import { useFormStatus } from 'react-dom'
import type { Address } from 'viem'
import { parseWallet } from '../wallet.ts'
import { askName } from './ask-name.ts'
import { Arrow } from './icons.tsx'
import { button, fieldText, link } from './styles.ts'

const INVALID = 'That is not a wallet address or an ENS name. An address is 0x followed by 40 characters. If yours looks right, check it for a typo.'

const find = async (text: string) => {
  const wallet = parseWallet(text)
  if (wallet) return { wallet }
  return text.includes('.') ? askName(text.trim()) : { error: INVALID }
}

// Leads to the result of a wallet, from any page.
export function WalletForm({ wallet, again, invalid, example }: { wallet?: Address; again?: boolean; invalid?: boolean; example?: boolean }) {
  const input = useRef<HTMLInputElement>(null)
  const [{ text, error }, setTyped] = useState<{ text?: string; error?: string }>({ text: wallet, error: invalid ? INVALID : undefined })

  // An action and not onSubmit: React keeps a press on Check that comes before this code has loaded, and runs it then.
  // The field has no name, so what the action gets is empty. A name could put the wallet in the URL.
  async function check() {
    const text = input.current!.value
    const found = await find(text)
    setTyped({ text, error: 'error' in found ? found.error : undefined }) // after an action React sets the field back to its defaultValue
    if ('error' in found) return input.current?.focus()
    const to = `/check#${found.wallet}`
    if (location.pathname + location.hash === to) location.reload() // the same wallet again
    else location.assign(to)
  }

  return (
    <form action={check} noValidate className="flex flex-col gap-2.5">
      <label htmlFor="wallet" className={again ? 'sr-only' : 'font-medium'}>Wallet address or ENS name</label>
      <div className={`flex rounded-md border bg-ground/85 p-1 outline-offset-2 outline-brand transition-colors duration-150 has-[input:focus-visible]:outline-2 ${error ? 'border-hot' : 'border-edge focus-within:border-brand hover:border-ink'}`}>
        <input
          ref={input}
          id="wallet"
          type="text"
          placeholder={again ? 'Your own wallet, 0x…' : '0x… or name.eth'}
          defaultValue={text}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          aria-invalid={!!error}
          aria-describedby={error ? 'wallet-error' : undefined}
          className={`h-11 min-w-0 flex-1 bg-transparent px-3 font-mono text-ellipsis outline-none ${fieldText}`}
        />
        <Submit again={!!wallet} />
      </div>
      {error && <p id="wallet-error" role="alert" className="font-medium text-hot">{error}</p>}
      {!again && <p className="text-quiet">Free and read-only. We never ask you to connect or sign.</p>}
      {example && <a href="/check#example" className={`${link} flex min-h-11 items-center self-start font-medium`}>See an example result</a>}
    </form>
  )
}

// Finding the wallet of a name takes a moment.
function Submit({ again }: { again: boolean }) {
  const { pending } = useFormStatus()
  return <button type="submit" disabled={pending} className={`${button.primary} disabled:cursor-progress disabled:opacity-70`}>{pending ? 'Looking up' : again ? 'Check again' : <>Check <Arrow /></>}</button>
}
