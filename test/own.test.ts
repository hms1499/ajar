import { expect, test } from 'vitest'
import { getAddress } from 'viem'
import own from '../data/own.json' with { type: 'json' }
import { isChainId } from '../src/chains.ts'
import { type Incident, loadDataset, publicList, withOwn } from '../src/data.ts'

const [mine] = own.incidents as Incident[]
const other = (contracts: Incident['contracts']): Incident => ({ slug: 'other', name: 'Other', date: '2026-01-01', description: '', stolen: 1, sources: [], contracts })
const list = (...incidents: Incident[]) => ({ sourceCommit: '', skipped: [], tokens: [], nfts: [], listDate: '2026-12-25', incidents })

test('adds the hacks we proved ourselves, and dates the list by the newest check', () => {
  const known = other([{ chainId: 1, address: mine.contracts[0].address }]) // the same address on another chain is another contract
  expect(withOwn(list(known))).toMatchObject({ listDate: mine.checked, incidents: [known, ...own.incidents] })
  expect(withOwn({ ...list(), listDate: '2030-01-01' }).listDate).toBe('2030-01-01')
})

test('shows no contract twice once the public list has it, in any letter case', () => {
  const [first, ...rest] = mine.contracts
  const lower = { ...first, address: first.address.toLowerCase() as typeof first.address }
  expect(withOwn(list(other([lower]))).incidents[1]).toEqual({ ...mine, contracts: rest })
  expect(withOwn(list(other(mine.contracts)))).toMatchObject({ listDate: '2026-12-25', incidents: [other(mine.contracts)] })
})

test('the data of the app has them, with their tokens, and no token twice', () => {
  const { incidents, tokens } = loadDataset()
  expect(incidents.map(i => i.slug)).toContain(mine.slug)
  expect(publicList.incidents.map(i => i.slug)).not.toContain(mine.slug)
  const keys = tokens.map(t => `${t.chainId}:${t.address.toLowerCase()}`)
  expect(new Set(keys).size).toBe(keys.length)
  for (const t of own.tokens) expect(keys).toContain(`${t.chainId}:${t.address.toLowerCase()}`)
})

test.each(own.incidents)('$slug is complete: a date, https sources with a transaction, and real addresses', i => {
  expect(i.slug).toMatch(/^[a-z0-9-]+$/)
  for (const date of [i.date, i.checked]) expect(new Date(date).toISOString().slice(0, 10)).toBe(date)
  expect(i.sources.every(s => URL.parse(s)?.protocol === 'https:')).toBe(true)
  expect(i.sources.some(s => /\/tx\/0x[0-9a-f]{64}$/.test(s))).toBe(true)
  expect(i.stolen).toBeGreaterThan(0)
  for (const c of [...i.contracts, ...own.tokens]) {
    expect(isChainId(c.chainId)).toBe(true)
    expect(getAddress(c.address)).toBe(c.address)
  }
})
