'use client'
import { useState } from 'react'
import { Pages } from './icons.tsx'
import { iconButton, linkAlone } from './styles.ts'

// As large as the icon it stands for, so the line keeps its height and nothing beside it moves.
const answer = 'flex size-11 cursor-pointer items-center text-sm whitespace-nowrap max-sm:pl-4'

// icon: in a list, where the word on every line would be too much. The answer is a word in both, because a check mark beside a hacked contract would look like good news.
export function Copy({ text, what, icon }: { text: string; what: string; icon?: boolean }) {
  const [word, setWord] = useState('Copy')
  const copy = () => navigator.clipboard.writeText(text).then(() => 'Copied', () => 'Not copied').then(setWord)
  const asIcon = icon && word === 'Copy'
  return (
    <button type="button" onClick={copy} onBlur={() => setWord('Copy')} title={icon ? 'Copy' : undefined} className={asIcon ? iconButton : icon ? answer : `${linkAlone} shrink-0 font-sans text-sm`}>
      {asIcon && <Pages />}
      <span aria-live="polite" className={asIcon ? 'sr-only' : ''}>{word}</span><span className="sr-only"> {what}</span>
    </button>
  )
}
