import { Arrow } from './icons.tsx'
import { button, main } from './styles.ts'

export const metadata = { title: 'Page not found' }

export default function NotFound() {
  return (
    <main className={`${main} items-start`}>
      <h1 className="text-title">This page does not exist</h1>
      <a href="/" className={button.primary}>Check a wallet <Arrow /></a>
    </main>
  )
}
