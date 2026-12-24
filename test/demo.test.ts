import type { Address } from 'viem'
import { expect, test } from 'vitest'
import { drainedFrom, type TransferLog } from '../scripts/demo.ts'

const address = (n: number): Address => `0x${String(n).padStart(40, '0')}`
const [USDC, WETH, R, Q] = [address(1), address(2), address(3), address(4)]
const transfer = (token: Address, from: Address, to: Address): TransferLog => ({ address: token, args: { from, to, value: 1n } })

test('finds the token and receiver with the most distinct senders', () => {
  const logs = [
    transfer(WETH, address(20), Q),
    transfer(USDC, address(10), R),
    transfer(USDC, address(11), R),
    transfer(USDC, address(12), R),
    transfer(USDC, address(10), Q),
  ]
  expect(drainedFrom(logs)).toEqual({ token: USDC, receiver: R, senders: [address(10), address(11), address(12)] })
})

test('counts a sender once even if it appears twice', () => {
  const logs = [transfer(USDC, address(10), R), transfer(USDC, address(10), R), transfer(WETH, address(11), Q), transfer(WETH, address(12), Q)]
  expect(drainedFrom(logs)).toEqual({ token: WETH, receiver: Q, senders: [address(11), address(12)] })
})
