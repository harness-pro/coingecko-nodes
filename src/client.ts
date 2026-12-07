// CoinGecko API (docs.coingecko.com): on-chain DEX data for every Solana pool and token, the long tail
// included. Paid plans only (Analyst and up for the megafilter). coingecko.ts reads the answers.
import { type PoolFilter, poolQuery, poolTokens, tokenCheck } from './coingecko.ts'

const API = 'https://pro-api.coingecko.com/api/v3/onchain'
const TIMEOUT_MS = 10_000

async function get(apiKey: string | undefined, path: string, query: Record<string, string> = {}): Promise<unknown> {
  if (!apiKey) throw new Error('COINGECKO_API_KEY is not set')
  const response = await fetch(`${API}${path}?${new URLSearchParams(query)}`, { headers: { 'x-cg-pro-api-key': apiKey }, signal: AbortSignal.timeout(TIMEOUT_MS) })
  if (!response.ok) throw new Error(`CoinGecko failed with HTTP ${response.status}`)
  return response.json()
}

/** Solana pools matching a filter as tokens, in its order: one page, at most 20 pools. */
export const coingeckoPools = async (apiKey: string | undefined, filter: PoolFilter) => poolTokens(await get(apiKey, '/pools/megafilter', poolQuery(filter)))

/** A Solana token's safety facts. */
export const coingeckoTokenCheck = async (apiKey: string | undefined, mint: string) => tokenCheck(await get(apiKey, `/networks/solana/tokens/${encodeURIComponent(mint)}/info`))
