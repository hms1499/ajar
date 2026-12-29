import { expect, test } from 'vitest'
import { leadKey, type Post } from '../src/detect/leads.ts'

const post = (text: string, author = 'someone'): Post => ({ id: '1', author, text, likes: 9, postedAt: '2026-12-29T00:00:00.000Z' })
const A = '0x' + 'aB'.repeat(20)

test.each([
  ['a call to revoke after an attack', 'Alert: @FooSwap was exploited. Revoke your approvals now.', 'fooswap'],
  ['an address when no project is named', `Router ${A} was drained, revoke approvals`, A.toLowerCase()],
  ['the project, not the security account or the tool', 'Per @blockaid_ and @RevokeCash: @FooSwap hacked, revoke approvals', 'fooswap'],
  ['the project, not a security account we do not search', 'Per @peckshield: @FooSwap hacked, revoke approvals', 'fooswap'],
])('finds a lead in %s', (_label, text, key) => expect(leadKey(post(text))).toBe(key))

test.each([
  ['plain advice', 'Revoke your old approvals every month, says @FooSwap'],
  ['an attack without approvals or address', '@FooSwap was hacked'],
  ['nothing named', 'We were exploited, please revoke approvals'],
])('finds no lead in %s', (_label, text) => expect(leadKey(post(text))).toBeUndefined())

test('an answer to a user counts only from a security account', () => {
  const text = '@user @FooSwap was exploited, revoke approvals'
  expect(leadKey(post(text))).toBeUndefined()
  expect(leadKey(post(text, 'CertiKAlert'))).toBeDefined()
})
