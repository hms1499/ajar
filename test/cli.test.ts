import { spawnSync } from 'node:child_process'
import { expect, test } from 'vitest'

const run = (...args: string[]) => spawnSync(process.execPath, ['src/cli.ts', ...args], { encoding: 'utf8' })

test.each([['an ENS name', 'vitalik.eth'], ['a short address', '0x1234'], ['a transaction hash', `0x${'a'.repeat(64)}`], ['an empty value', ''], ['a checksummed address with two digits swapped', '0xd8dA6BF26964aF9D7eEd9e03E53415D73aA96045']])(
  'rejects %s with one clear line',
  (_label, arg) => {
    const r = run(arg)
    expect(r.status).toBe(2)
    expect(r.stderr.trim()).toBe('Please pass a wallet address: 0x followed by 40 characters. If yours looks right, check it for a typo.')
    expect(r.stdout).toBe('')
  },
)

test('explains what is needed when no address is given', () => {
  const r = run()
  expect(r.status).toBe(2)
  expect(r.stderr).toContain('Please pass a wallet address')
})
