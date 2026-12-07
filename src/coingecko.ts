// CoinGecko's on-chain answers (GeckoTerminal data, JSON:API) as nodes read them: the query of a pool
// filter, a pool list as one token per item, a token's safety facts. Pure.
const SOL_MINT = 'So11111111111111111111111111111111111111112'
const USDC_MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'

/** How CoinGecko asks to be named beside its data (brand.coingecko.com/resources/attribution-guide). */
export const COINGECKO_SOURCE = { label: 'Powered by CoinGecko API', url: 'https://www.coingecko.com/en/api/' }

export const POOL_SORTS = ['trending5m', 'trending1h', 'trending6h', 'trending24h', 'volume24h', 'gainers1h', 'gainers24h', 'newest'] as const
export type PoolSort = (typeof POOL_SORTS)[number]

const SORT: Record<PoolSort, string> = {
  trending5m: 'm5_trending',
  trending1h: 'h1_trending',
  trending6h: 'h6_trending',
  trending24h: 'h24_trending',
  volume24h: 'h24_volume_usd_desc',
  gainers1h: 'h1_price_change_percentage_desc',
  gainers24h: 'h24_price_change_percentage_desc',
  newest: 'pool_created_at_desc',
}

export type PoolFilter = {
  sort: PoolSort
  minLiquidityUsd?: number
  minVolume24hUsd?: number
  minFdvUsd?: number
  maxFdvUsd?: number
  minAgeHours?: number
  maxAgeHours?: number
  minHolders?: number
  maxTop10HoldersPct?: number
  minBuys1h?: number
}

/** The megafilter's query for Solana pools; a limit left out is not sent. */
export function poolQuery(filter: PoolFilter): Record<string, string> {
  const ranges: Record<string, number | undefined> = {
    reserve_in_usd_min: filter.minLiquidityUsd,
    h24_volume_usd_min: filter.minVolume24hUsd,
    fdv_usd_min: filter.minFdvUsd,
    fdv_usd_max: filter.maxFdvUsd,
    pool_created_hour_min: filter.minAgeHours,
    pool_created_hour_max: filter.maxAgeHours,
    holder_count_min: filter.minHolders,
    top_10_holders_percentage_max: filter.maxTop10HoldersPct,
    buys_min: filter.minBuys1h,
  }
  const query: Record<string, string> = { networks: 'solana', include: 'base_token', sort: SORT[filter.sort] }
  for (const [name, value] of Object.entries(ranges)) if (value !== undefined) query[name] = String(value)
  if (filter.minBuys1h !== undefined) query.buys_duration = '1h'
  return query
}

// CoinGecko sends most numbers as strings, and null for what it does not know.
const num = (value: unknown) => (value === null || value === undefined || value === '' ? undefined : Number.isFinite(Number(value)) ? Number(value) : undefined)
const text = (value: unknown) => (typeof value === 'string' && value ? value : null)
const record = (value: unknown) => (value && typeof value === 'object' ? (value as Record<string, unknown>) : {})

/** `solana_<mint>` is how a token is named; the mint alone is what we trade. */
const mintOf = (id: unknown) => (typeof id === 'string' ? id.replace(/^solana_/, '') : '')

export type PoolToken = {
  mint: string
  symbol: string | null
  name: string | null
  pool: string
  /** Seconds. */
  createdAt: number | null
  priceUsd?: number
  fdvUsd?: number
  marketCapUsd?: number
  liquidityUsd?: number
  change5mPct?: number
  change1hPct?: number
  change24hPct?: number
  volume1hUsd?: number
  volume24hUsd?: number
  buys1h?: number
  sells1h?: number
  buyers1h?: number
  sellers1h?: number
}

/** What a pool is quoted in, when it is the pool's base: not a token to screen. */
const QUOTES = new Set([SOL_MINT, USDC_MINT])

/** A pool list as tokens, in its order: each pool's base token, once (its first pool), never SOL or USDC. */
export function poolTokens(body: unknown): PoolToken[] {
  const { data, included } = record(body)
  const tokens = new Map((Array.isArray(included) ? included : []).map((entry) => [String(record(entry).id), record(record(entry).attributes)]))
  const seen = new Set<string>()
  return (Array.isArray(data) ? data : []).flatMap((entry) => {
    const pool = record(record(entry).attributes)
    const id = record(record(record(record(entry).relationships).base_token).data).id
    const mint = mintOf(id)
    if (!mint || QUOTES.has(mint) || seen.has(mint)) return []
    seen.add(mint)
    const token = tokens.get(String(id)) ?? {}
    const created = Date.parse(String(pool.pool_created_at))
    const change = record(pool.price_change_percentage)
    const volume = record(pool.volume_usd)
    const hour = record(record(pool.transactions).h1)
    return [
      {
        mint,
        symbol: text(token.symbol),
        name: text(token.name),
        pool: String(pool.address ?? ''),
        createdAt: Number.isFinite(created) ? Math.floor(created / 1000) : null,
        priceUsd: num(pool.base_token_price_usd),
        fdvUsd: num(pool.fdv_usd),
        marketCapUsd: num(pool.market_cap_usd),
        liquidityUsd: num(pool.reserve_in_usd),
        change5mPct: num(change.m5),
        change1hPct: num(change.h1),
        change24hPct: num(change.h24),
        volume1hUsd: num(volume.h1),
        volume24hUsd: num(volume.h24),
        buys1h: num(hour.buys),
        sells1h: num(hour.sells),
        buyers1h: num(hour.buyers),
        sellers1h: num(hour.sellers),
      },
    ]
  })
}

export type TokenCheck = {
  mint: string
  symbol: string | null
  name: string | null
  /** GeckoTerminal's score, 0 to 100. */
  gtScore?: number
  verified: boolean
  /** Someone can still mint more. */
  canMint: boolean
  /** Someone can still freeze holders' tokens. */
  canFreeze: boolean
  honeypot: 'yes' | 'no' | 'unknown'
  holders?: number
  top10HoldersPct?: number
  devPct?: number
  /** Only while on a launchpad's curve. */
  graduationPct?: number
}

/** An authority that is still held: CoinGecko says `no` (or nothing) when it was given up. */
const held = (authority: unknown) => typeof authority === 'string' && authority !== '' && authority.toLowerCase() !== 'no'

/** A token's info as its safety facts. */
export function tokenCheck(body: unknown): TokenCheck {
  const data = record(record(body).data)
  const token = record(data.attributes)
  const mint = text(token.address) ?? mintOf(data.id)
  if (!mint) throw new Error('CoinGecko knows no such token')
  const holders = record(token.holders)
  const honeypot = token.is_honeypot
  return {
    mint,
    symbol: text(token.symbol),
    name: text(token.name),
    gtScore: num(token.gt_score),
    verified: token.gt_verified === true,
    canMint: held(token.mint_authority),
    canFreeze: held(token.freeze_authority),
    honeypot: honeypot === true || honeypot === 'yes' ? 'yes' : honeypot === false || honeypot === 'no' ? 'no' : 'unknown',
    holders: num(holders.count),
    top10HoldersPct: num(record(holders.distribution_percentage).top_10),
    devPct: num(token.developer_holding_percentage),
    graduationPct: num(record(token.launchpad_details).graduation_percentage),
  }
}
