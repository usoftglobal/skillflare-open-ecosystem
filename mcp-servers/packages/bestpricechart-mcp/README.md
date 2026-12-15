# `@bestpricechart/mcp-server`

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)

Official open-source Model Context Protocol (MCP) server for **[BestPriceChart](https://bestpricechart.com)** — giving AI agents (Claude Desktop, Cursor, VS Code, Windsurf, Antigravity, ChatGPT) live access to verified USD fair product price bands, accessory/parts-only trap detection, and category price benchmarks.

> **100% live snapshot data, zero synthetic prices:** Every query reads directly from `https://bestpricechart.com/api/search-index` and `https://bestpricechart.com/api/market-offers` with in-memory caching. Markets with fewer than 10 complete main-unit listings explicitly withhold their fair band (`fairBandUsd: null`) rather than fabricating an estimate.

## Tools

| Tool | Description | Citation Output |
| :--- | :--- | :--- |
| `search_fair_price` | Search tracked product markets by model/brand/slug to get interquartile USD fair bands (`fairLow`, `median`, `fairHigh`), sample counts, trap counts, and optional verified listings. | `https://bestpricechart.com/prices/<slug>` |
| `check_listing_trap` | Analyze an eBay/Amazon listing title and asking price for accessory-only, replacement-part, empty-box, or for-parts traps and compute exact USD/% delta vs fair market value. | `https://bestpricechart.com/prices/<slug>` |
| `get_category_price_band` | Aggregate real fair price bands across a BestPriceChart sector (`electronics`, `kitchen`, `energy-tools`, `sports-cycling`, etc.) or sub-category (`Smartphones`, `Mirrorless & DSLR Cameras`). | `https://bestpricechart.com/categories/<sector>` |

## Quickstart

### Run with `npx` (stdio, default)

```bash
npx -y @bestpricechart/mcp-server
```

### Run over Streamable HTTP

```bash
npx -y @bestpricechart/mcp-server --transport=http --port=3000
# MCP endpoint: http://127.0.0.1:3000/mcp
# Health check: http://127.0.0.1:3000/health
```

## Client Configuration

### Claude Desktop (`claude_desktop_config.json`)

```json
{
  "mcpServers": {
    "bestpricechart": {
      "command": "npx",
      "args": ["-y", "@bestpricechart/mcp-server"]
    }
  }
}
```

### Cursor (`.cursor/mcp.json`)

```json
{
  "mcpServers": {
    "bestpricechart": {
      "command": "npx",
      "args": ["-y", "@bestpricechart/mcp-server"]
    }
  }
}
```

### VS Code (`.vscode/mcp.json`)

```json
{
  "servers": {
    "bestpricechart": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "@bestpricechart/mcp-server"]
    }
  }
}
```

## Example Tool Calls

### 1. Look up fair price band for Meta Quest 3

```json
{
  "tool": "search_fair_price",
  "arguments": {
    "query": "Meta Quest 3",
    "include_offers": true
  }
}
```

### 2. Detect an accessory/box trap on a suspicious listing

```json
{
  "tool": "check_listing_trap",
  "arguments": {
    "title": "Meta Quest 3 128GB Original Box Only - No Headset Included",
    "listed_price_usd": 39,
    "shipping_usd": 8
  }
}
```

### 3. Check sector-level pricing across Consumer Electronics

```json
{
  "tool": "get_category_price_band",
  "arguments": {
    "category": "electronics",
    "limit": 5
  }
}
```

## Configuration Environment Variables

| Variable | Default | Description |
| :--- | :--- | :--- |
| `BESTPRICECHART_BASE_URL` | `https://bestpricechart.com` | Base URL for public JSON endpoints |
| `BESTPRICECHART_CACHE_TTL_MS` | `300000` (5 min) | In-memory cache TTL in milliseconds |
| `PORT` / `HOST` | `3000` / `127.0.0.1` | Listen address when using `--transport=http` |

## Development & Testing

```bash
npm run build
npm test          # Deterministic unit tests (offline)
npm run test:live # Live smoke tests against https://bestpricechart.com
```

## License

MIT — see [LICENSE](./LICENSE).
