import assert from 'node:assert/strict'
import { test } from 'node:test'
import { poolQuery, poolTokens, tokenCheck } from './coingecko.ts'
const SOL_MINT = 'So11111111111111111111111111111111111111112'

const MINT = 'Dfh5DzRgSvvCFDoYc2ciTkMrbDfRKybA4SoFbPmApump'

test('a pool filter sends only the limits that are set', () => {
  assert.deepEqual(poolQuery({ sort: 'trending1h', minLiquidityUsd: 10_000, maxAgeHours: 48 }), {
    networks: 'solana',
    include: 'base_token',
    sort: 'h1_trending',
    reserve_in_usd_min: '10000',
    pool_created_hour_max: '48',
  })
  assert.equal(poolQuery({ sort: 'newest', minBuys1h: 50 }).buys_duration, '1h')
})

const pool = (address: string, baseMint: string, attributes = {}) => ({
  id: `solana_${address}`,
  type: 'pool',
  attributes: { address, pool_created_at: '2026-12-01T00:00:00Z', base_token_price_usd: '0.5', fdv_usd: '500000', market_cap_usd: null, reserve_in_usd: '40000.5', price_change_percentage: { m5: '1.5', h1: '-3', h24: '120' }, volume_usd: { h1: '1000', h24: '90000' }, transactions: { h1: { buys: 12, sells: 4, buyers: 9, sellers: 3 } }, ...attributes },
  relationships: { base_token: { data: { id: `solana_${baseMint}`, type: 'token' } } },
})

test('a pool list is one token per item: the base token, once, never SOL', () => {
  const tokens = poolTokens({
    data: [pool('poolA', MINT), pool('poolB', MINT), pool('poolC', SOL_MINT)],
    included: [{ id: `solana_${MINT}`, type: 'token', attributes: { address: MINT, symbol: 'WOJAK', name: 'Wojak' } }],
  })
  assert.deepEqual(tokens, [
    { mint: MINT, symbol: 'WOJAK', name: 'Wojak', pool: 'poolA', createdAt: 1_796_083_200, priceUsd: 0.5, fdvUsd: 500_000, marketCapUsd: undefined, liquidityUsd: 40_000.5, change5mPct: 1.5, change1hPct: -3, change24hPct: 120, volume1hUsd: 1000, volume24hUsd: 90_000, buys1h: 12, sells1h: 4, buyers1h: 9, sellers1h: 3 },
  ])
  assert.deepEqual(poolTokens({}), [])
})

test("a token's check reads authorities, honeypot and holders", () => {
  const info = (attributes: Record<string, unknown>) => ({ data: { id: `solana_${MINT}`, type: 'token', attributes: { address: MINT, symbol: 'WOJAK', name: 'Wojak', ...attributes } } })
  assert.deepEqual(
    tokenCheck(info({ gt_score: 72.7, gt_verified: true, mint_authority: 'no', freeze_authority: null, is_honeypot: 'unknown', holders: { count: 1200, distribution_percentage: { top_10: '18.5' } }, developer_holding_percentage: '10.72', launchpad_details: { graduation_percentage: 100 } })),
    { mint: MINT, symbol: 'WOJAK', name: 'Wojak', gtScore: 72.7, verified: true, canMint: false, canFreeze: false, honeypot: 'unknown', holders: 1200, top10HoldersPct: 18.5, devPct: 10.72, graduationPct: 100 },
  )
  const risky = tokenCheck(info({ mint_authority: '9xQeWvG816bUx9EPjHmaT23yvVM2ZWbrrpZb9PusVFin', freeze_authority: 'yes', is_honeypot: true }))
  assert.deepEqual([risky.canMint, risky.canFreeze, risky.honeypot, risky.verified], [true, true, 'yes', false])
  assert.throws(() => tokenCheck({ data: null }), /no such token/)
})
