// The two HarnessPro nodes as the platform defines them: params (zod), what each adds to an item, and
// `run`. In HarnessPro the same definitions feed the palette, the form, the MCP catalog and the runner.
import { z } from 'zod'
import { coingeckoPools, coingeckoTokenCheck } from './client.ts'
import { COINGECKO_SOURCE, POOL_SORTS } from './coingecko.ts'

const usd = () => z.coerce.number().min(0)

/** One item per token found: the next nodes run once per token. */
export const pools = {
  type: 'pools',
  label: 'Pool screener',
  description: 'Solana tokens by your own filter over every DEX pool, the long tail included; one item per token.',
  source: COINGECKO_SOURCE,
  output: 'mint, symbol, name, pool, createdAt (s), priceUsd, fdvUsd, marketCapUsd, liquidityUsd, change5mPct, change1hPct, change24hPct, volume1hUsd, volume24hUsd, buys1h, sells1h, buyers1h, sellers1h',
  params: z.object({
    sort: z.enum(POOL_SORTS).default('trending1h').describe('trending: by trades, volume and attention over that long; gainers: by price change; newest: by pool age'),
    limit: z.coerce.number().int().min(1).max(20).default(5).describe('Tokens to pass on'),
    minLiquidityUsd: usd().default(10_000).describe('Pool liquidity, at least'),
    minVolume24hUsd: usd().optional().describe('24 h volume, at least'),
    minFdvUsd: usd().optional().describe('Fully diluted value, at least'),
    maxFdvUsd: usd().optional().describe('Fully diluted value, at most'),
    minAgeHours: z.coerce.number().min(0).optional().describe('Pool age, at least'),
    maxAgeHours: z.coerce.number().min(0).optional().describe('Pool age, at most'),
    minHolders: z.coerce.number().int().min(0).optional().describe('Holders, at least'),
    maxTop10HoldersPct: z.coerce.number().min(0).max(100).optional().describe('Share of the ten largest holders, at most (%)'),
    minBuys1h: z.coerce.number().int().min(0).optional().describe('Buys in the last hour, at least'),
  }),
  run: async (apiKey: string | undefined, given: unknown) => {
    const { limit, ...filter } = pools.params.parse(given)
    return (await coingeckoPools(apiKey, filter)).slice(0, limit)
  },
}

export const tokenCheck = {
  type: 'tokenCheck',
  label: 'Token check',
  description: "A Solana token's safety facts, to gate a buy with an If.",
  source: COINGECKO_SOURCE,
  output: 'mint, symbol, name, gtScore (0 to 100), verified, canMint (more can be minted), canFreeze (holders can be frozen), honeypot (yes, no, unknown), holders, top10HoldersPct, devPct, graduationPct (only on a launchpad curve)',
  params: z.object({ mint: z.string().min(32).max(44).describe('Token mint, e.g. {{ item.pools.mint }}') }),
  run: async (apiKey: string | undefined, given: unknown) => coingeckoTokenCheck(apiKey, tokenCheck.params.parse(given).mint),
}
