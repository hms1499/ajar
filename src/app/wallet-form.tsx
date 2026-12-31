'use client'
import { type ReactNode, useRef, useState } from 'react'
import { useFormStatus } from 'react-dom'
import type { Address } from 'viem'
import { CHAIN_IDS } from '../chains.ts'
import { parseWallet } from '../wallet.ts'
import { askName } from './ask-name.ts'
import { Arrow, Search } from './icons.tsx'
import { ChainLogos } from './logos.tsx'
import { button, fieldBox, input as inputLook, linkAlone } from './styles.ts'

const INVALID = 'That is not a wallet address or an ENS name. An address is 0x followed by 40 characters. If yours looks right, check it for a typo.'
const EMPTY = 'Paste a wallet address or type an ENS name first.'

const find = async (text: string) => {
  if (!text.trim()) return { error: EMPTY }
  const wallet = parseWallet(text)
  if (wallet) return { wallet }
  return text.includes('.') ? askName(text.trim()) : { error: INVALID }
}

// Leads to the result of a wallet, from any page. children: one more link beside the example.
export function WalletForm({ wallet, again, invalid, example, children }: { wallet?: Address; again?: boolean; invalid?: boolean; example?: boolean; children?: ReactNode }) {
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
    <form action={check} noValidate className="flex flex-col gap-2">
      <label htmlFor="wallet" className="sr-only">Wallet address or ENS name</label>
      <div className={`${fieldBox} ${error ? 'border-hot' : 'border-edge hover:border-ink'}`}>
        <span className="pointer-events-none pl-3 text-quiet"><Search /></span>
        <input
          ref={input}
          id="wallet"
          type="text"
          placeholder={again ? 'Your own wallet' : 'Wallet or ENS name'}
          defaultValue={text}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          aria-invalid={!!error}
          aria-describedby={error ? 'wallet-error' : undefined}
          className={`${inputLook} font-mono placeholder:font-sans`}
        />
        <Submit again={!!wallet} />
      </div>
      {error && <p id="wallet-error" role="alert" className="animate-enter font-medium text-hot">{error}</p>}
      {!again && (
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <p className="text-sm text-quiet">Free and read-only. Nothing to connect or sign.</p>
          <ChainLogos ids={CHAIN_IDS} />
        </div>
      )}
      <div className="flex flex-wrap gap-x-6 empty:hidden">
        {example && <a href="/check#example" className={linkAlone}>See an example result</a>}
        {children}
      </div>
    </form>
  )
}

// Finding the wallet of a name takes a moment. On phones the arrow makes room for the words in the field.
function Submit({ again }: { again: boolean }) {
  const { pending } = useFormStatus()
  return <button type="submit" disabled={pending} className={button.inField}>{pending ? 'Looking up' : again ? 'Check again' : <>Check <span className="max-sm:hidden"><Arrow /></span></>}</button>
}
