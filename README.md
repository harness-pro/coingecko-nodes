# HarnessPro × CoinGecko: long-tail nodes for Solana trading agents

[HarnessPro](https://harnesspro.ai) is a builder for trading agents on Solana: an agent is a graph of nodes from one trigger to buys and sells, built in the web editor or by an AI over MCP.

This repository holds the part built for the **Long Tail hackathon** (CoinGecko API × Superteam): two nodes that let an agent find and vet tokens across every Solana DEX pool, using CoinGecko's on-chain data.

| Node | What it does | CoinGecko endpoint |
| --- | --- | --- |
| **Pool screener** (`pools`) | Tokens by your own filter: liquidity, volume, FDV, pool age, holders, top-10 share, buys per hour; sorted by trending, gainers, volume or age. One item per token. | `GET /onchain/pools/megafilter` |
| **Token check** (`tokenCheck`) | A token's safety facts: GT Score, mint and freeze authority, honeypot flag, holders, top-10 share, developer share. Gates a buy with an If. | `GET /onchain/networks/solana/tokens/{address}/info` |

The rest of HarnessPro (editor, runner, wallets, trading) is closed source. The files here are the ones the platform runs, with the platform's imports taken out so they run alone.

## What was built from 1 Dec onwards

HarnessPro existed before the hackathon. Everything in this repository is new since 1 December 2026:

- the CoinGecko client (`src/client.ts`) and the reading of its answers (`src/coingecko.ts`, tested in `src/coingecko.test.ts`)
- the two node types (`src/nodes.ts`), live in the HarnessPro editor and its MCP server
- the example agent (`example/agent.json`)

Before this, an agent could only pick memecoins from four fixed lists. Now it screens the whole long tail by its own filter and checks each token before it buys.

## How Coingecko API is used

CoinGecko data is the agent's eyes: it decides what the agent looks at and whether it may buy.

1. **Discovery.** The Pool screener calls the megafilter with `networks=solana` and the user's limits (`reserve_in_usd_min`, `h24_volume_usd_min`, `fdv_usd_min/max`, `pool_created_hour_min/max`, `holder_count_min`, `top_10_holders_percentage_max`, `buys_min`) and a sort (`h1_trending`, `h24_volume_usd_desc`, `pool_created_at_desc`, …). Each pool's base token becomes one item with its price, liquidity, FDV, price changes, volume and buyer and seller counts.
2. **Vetting.** The Token check reads the token's info and turns it into facts an If node can test: `canMint`, `canFreeze`, `honeypot`, `gtScore`, `top10HoldersPct`, `devPct`.
3. **Decision and trade.** Later nodes read these as `{{ item.pools.mint }}` or `{{ item.check.gtScore }}`: an If gate, an LLM prompt, a Buy.

In HarnessPro both nodes show "Powered by CoinGecko API" next to their output, as the attribution guide asks.

## How Solana is used

- Both nodes read Solana on-chain data only (`networks=solana`).
- The agent trades what it finds: HarnessPro swaps through Jupiter from the agent's own Solana wallet, in paper or live mode, with a take profit and a stop loss on every buy.

## The example agent

`example/agent.json` is a HarnessPro graph:

```
Schedule (15 min) → Pool screener → Token check → If no mint authority → If no freeze authority → If GT Score ≥ 60 → If top-10 share ≤ 35 % → Buy (paper, TP 40 %, SL 15 %)
```

## Setup

Needs Node 22 and a CoinGecko API key (Analyst plan or higher: the megafilter is a paid endpoint).

```sh
pnpm install
cp .env.example .env   # put your key in COINGECKO_API_KEY
pnpm example           # screens pools, checks each token, prints which ones the agent would buy
pnpm test
```

`pnpm example` runs the example agent's data path once against the API and trades nothing.

## Screenshots

_To come: the nodes in the editor, a test run's output, the agent built over MCP._

---

Powered by [CoinGecko API](https://www.coingecko.com/en/api/)
