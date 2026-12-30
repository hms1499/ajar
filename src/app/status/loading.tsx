import { page } from '../styles.ts'

export default function Loading() {
  return (
    <main className={`${page} flex flex-col gap-3 py-9 sm:py-12`}>
      <h1 className="text-title">Asking the four Bittensor subnets</h1>
      <p className="text-soft">We call each of them now, so this can take a few seconds.</p>
    </main>
  )
}
