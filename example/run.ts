// The example agent's data path, run once against the CoinGecko API: screen pools, check each token,
// and say which ones the agent would buy. It trades nothing; the trade happens in HarnessPro.
import { readFileSync } from 'node:fs'
import { pools, tokenCheck } from '../src/nodes.ts'

const apiKey = process.env.COINGECKO_API_KEY
const graph = JSON.parse(readFileSync(new URL('./agent.json', import.meta.url), 'utf8')) as { nodes: { type: string; params: Record<string, unknown> }[] }
const paramsOf = (type: string) => graph.nodes.find((node) => node.type === type)!.params
const limitOf = (field: string) => Number(graph.nodes.find((node) => node.type === 'if' && String(node.params.left).includes(field))!.params.right)
const minScore = limitOf('gtScore')
const maxTop10Pct = limitOf('top10HoldersPct')

const found = await pools.run(apiKey, paramsOf('pools'))
const rows = []
for (const token of found) {
  const check = await tokenCheck.run(apiKey, { mint: token.mint })
  const buy = !check.canMint && !check.canFreeze && (check.gtScore ?? 0) >= minScore && (check.top10HoldersPct ?? 100) <= maxTop10Pct
  rows.push({ symbol: token.symbol, mint: token.mint, liquidityUsd: token.liquidityUsd, change1hPct: token.change1hPct, gtScore: check.gtScore && Math.round(check.gtScore), canMint: check.canMint, canFreeze: check.canFreeze, top10Pct: check.top10HoldersPct, buy })
}
console.table(rows)
console.log(`${pools.source.label}: ${pools.source.url}`)
