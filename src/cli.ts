import { type Address, getAddress, isAddress } from 'viem'
import { checkWallet, sn19Reader } from './check.ts'
import { loadDataset } from './data.ts'
import { exitCode, formatReport } from './report.ts'

const input = process.argv[2]?.trim() ?? ''

if (isAddress(input, { strict: false })) {
  const wallet = getAddress(input.toLowerCase() as Address)
  const data = loadDataset()
  const results = await checkWallet(wallet, data, sn19Reader)
  console.log(formatReport(wallet, results, data))
  process.exitCode = exitCode(results)
} else {
  console.error('Please pass a wallet address that starts with 0x and has 40 characters after it.')
  process.exitCode = 2
}
