import { checkWallet, liveReader } from './check.ts'
import { loadDataset } from './data.ts'
import { exitCode, formatReport } from './report.ts'
import { parseWallet } from './wallet.ts'

const wallet = parseWallet(process.argv[2] ?? '')

if (wallet) {
  const data = loadDataset()
  const results = await checkWallet(wallet, data, liveReader)
  console.log(formatReport(wallet, results, data))
  process.exitCode = exitCode(results)
} else {
  console.error('Please pass a wallet address: 0x followed by 40 characters. If yours looks right, check it for a typo.')
  process.exitCode = 2
}
