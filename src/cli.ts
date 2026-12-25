import { getAddress, isAddress } from 'viem'
import { checkWallet, liveReader } from './check.ts'
import { loadDataset } from './data.ts'
import { exitCode, formatReport } from './report.ts'

const input = process.argv[2]?.trim() ?? ''

// The strict check rejects a mixed-case address whose checksum is wrong, so a typo cannot check someone else's wallet.
if (isAddress(input)) {
  const wallet = getAddress(input)
  const data = loadDataset()
  const results = await checkWallet(wallet, data, liveReader)
  console.log(formatReport(wallet, results, data))
  process.exitCode = exitCode(results)
} else {
  console.error('Please pass a wallet address: 0x followed by 40 characters. If yours looks right, check it for a typo.')
  process.exitCode = 2
}
