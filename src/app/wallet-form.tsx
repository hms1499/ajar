'use client'
import { type FormEvent, useState } from 'react'
import type { Address } from 'viem'
import { INVALID_WALLET, parseWallet } from '../wallet.ts'
import { Arrow } from './icons.tsx'
import { button, link } from './styles.ts'

// Leads to the result of a wallet, from any page.
export function WalletForm({ wallet, again, invalid: wrong = false, example }: { wallet?: Address; again?: boolean; invalid?: boolean; example?: boolean }) {
  const [invalid, setInvalid] = useState(wrong)

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const parsed = parseWallet((event.currentTarget.elements.namedItem('wallet') as HTMLInputElement).value)
    setInvalid(!parsed)
    if (!parsed) return
    const to = `/check#${parsed}`
    if (location.pathname + location.hash === to) location.reload() // the same wallet again
    else location.assign(to)
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-2.5">
      <label htmlFor="wallet" className={again ? 'sr-only' : 'font-medium'}>Wallet address</label>
      <div className="flex rounded-md border border-edge bg-ground/85 p-1 transition-colors duration-150 focus-within:border-brand hover:border-ink">
        <input
          id="wallet"
          type="text"
          placeholder={again ? 'Your own wallet, 0x…' : '0x…'}
          defaultValue={wallet}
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
