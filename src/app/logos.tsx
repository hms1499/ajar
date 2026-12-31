import { CHAINS, type ChainId } from '../chains.ts'

const TOKENS = ['DAI', 'USDC', 'USDT', 'WBTC', 'WETH']

// Plain img: these are small local SVG files, which next/image does not optimise.
export const ChainLogo = ({ id, size = 20, named = false }: { id: ChainId; size?: number; named?: boolean }) => (
  <img src={`/chains/${id}.svg`} width={size} height={size} alt={named ? CHAINS[id].name : ''} className="shrink-0 rounded-sm" />
)

export const ChainLogos = ({ ids }: { ids: ChainId[] }) => (
  <span className="flex gap-1">{ids.map(id => <ChainLogo key={id} id={id} size={18} named />)}</span>
)

export const TokenLogo = ({ symbol, size = 28 }: { symbol: string; size?: number }) =>
  TOKENS.includes(symbol) ? (
    <img src={`/tokens/${symbol}.svg`} width={size} height={size} alt="" className="shrink-0 rounded-full" />
  ) : (
    <span aria-hidden="true" style={{ width: size, height: size }} className="grid shrink-0 place-items-center rounded-full border border-edge text-sm">{[...symbol][0]}</span>
  )
