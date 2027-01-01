'use client'
import { type KeyboardEvent as Key, useEffect, useRef, useState } from 'react'
import { writeFilter } from '../hacks.ts'
import { shortAddress } from '../report.ts'
import { NOT_LISTED } from '../view.ts'
import { parseWallet } from '../wallet.ts'
import { askName } from './ask-name.ts'
import { Close, Search } from './icons.tsx'
import { field, iconButton, input, label, option, sheet } from './styles.ts'
import { toggleTheme } from './theme-toggle.tsx'

type Item = { name: string; note?: string; href?: string; ens?: string } // without href or ens it is the theme
const THEME: Item = { name: 'Switch theme', note: 'Light or dark' }

const ENS = /^[^\s./][^\s/]*\.[^\s./]+$/

// Caps Lock turns k into K.
export const isShortcut = (e: KeyboardEvent) => (e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'k'

// Every word has to be in the name or in the note. A pasted address leads to its check, and then to the list of hacks, because it can be a contract too.
export function results(pages: Item[], hacks: Item[], text: string): [string, Item[]][] {
  const wallet = parseWallet(text)
  if (wallet) {
    const note = shortAddress(wallet)
    return [['Wallet', [{ name: 'Check this wallet', note, href: `/check#${wallet}` }]], ['Hacks', [{ name: 'Look for this contract', note, href: `/hacks${writeFilter({ name: wallet })}` }]]]
  }
  const words = text.toLowerCase().split(/\s+/)
  const groups: [string, Item[]][] = [['Pages', pages], ['Settings', [THEME]], ['Hacks', hacks]]
  const found = groups
    .map(([name, items]): [string, Item[]] => [name, items.filter(i => words.every(w => `${i.name} ${i.note ?? ''}`.toLowerCase().includes(w)))])
    .filter(([, items]) => items.length > 0)
  const ens = text.trim()
  return ENS.test(ens) ? [...found, ['Wallet', [{ name: `Check ${ens}`, note: 'ENS name', ens }]]] : found
}

const id = (at: number) => `result-${at}`

// Everything Ajar has, from every page: Ctrl K, or the magnifying glass in the header. Below 360px there is no room for it there.
export function Palette({ pages, hacks }: { pages: Item[]; hacks: Item[] }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [text, setText] = useState<string>() // none until it was opened once, so no page carries the list twice
  const [at, setAt] = useState(0)
  const [news, setNews] = useState('') // about the name that is looked up
  const asking = useRef<string>(undefined)
  const groups = text === undefined ? [] : results(pages, hacks, text)
  const count = groups.reduce((sum, [, items]) => sum + items.length, 0)
  const close = () => dialog.current!.close()

  function type(text: string) {
    setText(text)
    setAt(0)
    setNews('')
    asking.current = undefined
  }

  function open() {
    type('')
    dialog.current!.showModal()
  }

  async function checkName(name: string) {
    if (asking.current === name) return
    asking.current = name
    setNews(`Looking up ${name}`)
    const found = await askName(name)
    if (asking.current !== name || !dialog.current!.open) return // somebody typed on, or left
    asking.current = undefined
    if ('error' in found) return setNews(found.error)
    close()
    location.assign(`/check#${found.wallet}`)
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!isShortcut(e)) return
      e.preventDefault()
      if (dialog.current!.open) close()
      else open()
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [])

  function onKeyDown(e: Key) {
    if (!count || e.nativeEvent.isComposing) return // somebody is still typing a letter, such as ế
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key]
    if (step) {
      const next = (at + step + count) % count
      setAt(next)
      document.getElementById(id(next))?.scrollIntoView({ block: 'nearest' })
    } else if (e.key === 'Enter') document.getElementById(id(at))?.click()
    else return
    e.preventDefault()
  }

  let n = 0
  const row = ({ name, note, href, ens }: Item) => {
    const i = n++
    const props = { id: id(i), role: 'option', 'aria-selected': i === at, tabIndex: -1, className: option, onMouseMove: () => setAt(i) }
    const words = <><span className="truncate">{name}</span>{note && <span className={`${label} shrink-0`}>{note}</span>}</>
    return href ? <a key={href} href={href} onClick={close} {...props}>{words}</a> : <button key={name} type="button" onClick={() => { if (ens) return void checkName(ens); toggleTheme(); close() }} {...props}>{words}</button>
  }

  return (
    <>
      <button type="button" onClick={open} aria-label="Search" aria-haspopup="dialog" aria-keyshortcuts="Meta+K Control+K" title="Search (Ctrl K or ⌘K)" className={`${iconButton} max-[22.5rem]:hidden`}><Search /></button>
      <dialog ref={dialog} aria-label="Search Ajar" onClick={e => e.target === e.currentTarget && close()} className={sheet}>
        <div className="flex flex-col gap-2 p-3">
          <div className="flex items-center gap-1">
            <label className={`${field} min-w-0 flex-1`}>
              <span className="sr-only">Find a page or a hack, or paste a wallet</span>
              <span className="text-quiet"><Search /></span>
              <input
                type="text"
                role="combobox"
                aria-expanded={count > 0}
                aria-controls="results"
                aria-activedescendant={count ? id(at) : undefined}
                aria-autocomplete="list"
                enterKeyHint="go"
                value={text ?? ''}
                onChange={e => type(e.target.value)}
                onKeyDown={onKeyDown}
                placeholder="Hack, page or wallet"
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
                className={input}
              />
            </label>
            <button type="button" onClick={close} aria-label="Close" className={iconButton}><Close /></button>
          </div>
          <div id="results" role="listbox" aria-label="Results" className="max-h-[min(30rem,60dvh)] overflow-y-auto overscroll-contain">
            {groups.map(([name, items]) => (
              <div key={name} role="group" aria-label={name}>
                <p aria-hidden="true" className={`${label} px-3 py-2`}>{name}</p>
                {items.map(row)}
              </div>
            ))}
          </div>
          <p role="status" className="px-3 pb-2 text-soft empty:hidden">{news || (text !== undefined && !count && `No page or hack on our list matches this. ${NOT_LISTED}`)}</p>
        </div>
      </dialog>
    </>
  )
}
