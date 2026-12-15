# Skillflare Open Ecosystem

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)

Open-source MIT tools, Model Context Protocol (MCP) servers, and browser utilities built on top of our live public pricing datasets: **[AIPriceChart](https://aipricechart.com)**, **[BestPriceChart](https://bestpricechart.com)**, **[CloudBillChart](https://cloudbillchart.com)**, and **[TopUpChart](https://topupchart.com)**.

Every tool consumes **100% live public data** (zero synthetic prices or fabricated estimates) and always cites canonical source URLs.

## Glama MCP Registry

<a href="https://glama.ai/mcp/servers/usoftglobal/skillflare-open-ecosystem">
  <img width="380" height="200" src="https://glama.ai/mcp/servers/usoftglobal/skillflare-open-ecosystem/badge" alt="BestPriceChart, CloudBillChart & TopUpChart MCP Servers" />
</a>

Browse the servers' tools, check quality scores, and test them online using [MCP Inspector](https://glama.ai/mcp/inspector) on the [Glama MCP Server Listing](https://glama.ai/mcp/servers/usoftglobal/skillflare-open-ecosystem).

## Projects

### 1. Open-Source MCP Servers (`mcp-servers/`)

TypeScript MCP servers built with the official `@modelcontextprotocol/sdk`, supporting both **stdio** (default for `npx` / Claude Desktop / Cursor / VS Code / Windsurf) and **Streamable HTTP** (`--transport=http`).

| Package | Live Data Source | MCP Tools |
| :--- | :--- | :--- |
| [`aipricechart-mcp`](./mcp-servers/packages/aipricechart-mcp) | `aipricechart.com` live LLM/AIGC index, model pages & ECB FX rates (279+ LLMs, 49+ providers) | `compare_ai_model_pricing`, `compare_subscription_vs_api`, `list_ai_models_and_tools` |
| [`bestpricechart-mcp`](./mcp-servers/packages/bestpricechart-mcp) | `bestpricechart.com/api/search-index` & `/api/market-offers` (798 markets) | `search_fair_price`, `check_listing_trap`, `get_category_price_band` |
| [`cloudbillchart-mcp`](./mcp-servers/packages/cloudbillchart-mcp) | `cloudbillchart.com/api/plans` (595 SKUs, 18 providers, 16 regions) | `compare_cloud_vps`, `estimate_monthly_cloud_bill` |
| [`topupchart-mcp`](./mcp-servers/packages/topupchart-mcp) | `topupchart.com` live catalog & FX rates (45 games, 16 platforms) | `compare_game_topup_rates`, `find_cheapest_topup_region` |

### 2. BestPriceChart Chrome & Edge Extension (`bestpricechart-extension/`)

Free, MIT-licensed Manifest V3 extension for eBay and Amazon product pages:
- Parses listing title and listed USD price directly in the browser.
- Flags common accessory, replacement-part, empty-box, and for-parts listing traps.
- Fetches real fair-price bands via the MV3 background service worker with local caching and honest offline/no-match states.
- Zero personal data collection (see [`bestpricechart-extension/PRIVACY.md`](./bestpricechart-extension/PRIVACY.md)).

### 3. Submission & Launch Kit (`launch-kit/`)

Factual, data-backed templates for `awesome-mcp-servers` PRs, Show HN, Product Hunt, Dev.to, and Hashnode.

## Local Verification

```bash
# Build, unit test, and live smoke test all 3 MCP servers
cd mcp-servers
npm install
npm run typecheck
npm test
npm run test:live

# Typecheck, build, test, and package Chrome/Edge extension zip
cd ../bestpricechart-extension
npm install
npm test
```

## License

MIT — see [LICENSE](./LICENSE).
