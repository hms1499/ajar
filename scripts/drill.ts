// Runs the built site with some services out of reach, to see what a visitor gets then. Nothing is written: the live database is opened read-only.
// Usage: BLOCK=blockmachine.io npm run drill
// BLOCK is a list of parts of host names, such as `blockmachine.io,publicnode.com`, and `database`.
import { existsSync, rmSync } from 'node:fs'

const blocked = (process.env.BLOCK ?? '').split(',').filter(Boolean)
if (existsSync('.env')) process.loadEnvFile('.env')
if (blocked.includes('database')) {
  process.env.DATABASE_URL = 'postgres://nobody:nothing@127.0.0.1:1/none'
} else if (process.env.DATABASE_URL) {
  const url = new URL(process.env.DATABASE_URL)
  url.searchParams.set('options', '-c default_transaction_read_only=on')
  process.env.DATABASE_URL = url.href
}
rmSync('.next/cache', { recursive: true, force: true }) // what was stored before would hide the outage

const real = globalThis.fetch
globalThis.fetch = (input, init) => {
  const { host } = new URL(input instanceof Request ? input.url : String(input))
  return blocked.some(part => host.includes(part)) ? Promise.reject(new TypeError(`${host} is blocked for the drill`)) : real(input, init)
}
