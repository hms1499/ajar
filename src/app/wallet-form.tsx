'use client'
import { useRef, useState } from 'react'
import type { Address } from 'viem'
import { INVALID_WALLET, parseWallet } from '../wallet.ts'
import { Arrow } from './icons.tsx'
import { button, link } from './styles.ts'

// Leads to the result of a wallet, from any page.
export function WalletForm({ wallet, again, invalid: wrong = false, example }: { wallet?: Address; again?: boolean; invalid?: boolean; example?: boolean }) {
  const input = useRef<HTMLInputElement>(null)
  const [{ text, invalid }, setTyped] = useState<{ text?: string; invalid: boolean }>({ text: wallet, invalid: wrong })

  // An action and not onSubmit: React keeps a press on Check that comes before this code has loaded, and runs it then.
  // The field has no name, so what the action gets is empty. A name could put the wallet in the URL.
  function check() {
    const text = input.current!.value
    const parsed = parseWallet(text)
    setTyped({ text, invalid: !parsed }) // after an action React sets the field back to its defaultValue
    if (!parsed) return input.current!.focus()
    const to = `/check#${parsed}`
    if (location.pathname + location.hash === to) location.reload() // the same wallet again
    else location.assign(to)
  }

  return (
    <form action={check} noValidate className="flex flex-col gap-2.5">
      <label htmlFor="wallet" className={again ? 'sr-only' : 'font-medium'}>Wallet address</label>
      <div className={`flex rounded-md border bg-ground/85 p-1 outline-offset-2 outline-brand transition-colors duration-150 has-[input:focus-visible]:outline-2 ${invalid ? 'border-hot' : 'border-edge focus-within:border-brand hover:border-ink'}`}>
        <input
          ref={input}
          id="wallet"
          type="text"
          placeholder={again ? 'Your own wallet, 0x…' : '0x…'}
          defaultValue={text}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          aria-invalid={invalid}
          aria-describedby={invalid ? 'wallet-error' : undefined}
          className="h-11 min-w-0 flex-1 bg-transparent px-3 font-mono text-[15px] text-ellipsis outline-none"
        />
        <button type="submit" className={button.primary}>{wallet ? 'Check again' : <>Check <Arrow /></>}</button>
      </div>
      {invalid && <p id="wallet-error" role="alert" className="font-medium text-hot">{INVALID_WALLET}</p>}
      {!again && <p className="text-quiet">Free and read-only. We never ask you to connect or sign.</p>}
      {example && <a href="/check#example" className={`${link} flex min-h-11 items-center self-start font-medium`}>See an example result</a>}
    </form>
  )
}
