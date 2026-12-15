# `@topupchart/mcp-server`

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)

Official open-source Model Context Protocol (MCP) server for **[TopUpChart](https://topupchart.com)** — comparing real out-of-pocket game top-up and digital gift card costs AFTER payment gateway fees across UID-only platforms and authorized stores.

> **100% live data, UID-only safety:** Reads live pack rates, checkout fee schedules, and FX rates directly from `https://topupchart.com/`. Login/password-sharing services are permanently excluded.

## Tools

| Tool | Description | Citation Output |
| :--- | :--- | :--- |
| `compare_game_topup_rates` | Compare listed price, exact gateway checkout fee (Card, PayPal, Apple Pay, Razer Gold), true post-fee USD & local-currency total, and savings vs Official Store across 45 games and gift cards. | `https://topupchart.com/games/<slug>` & `/platforms/<slug>` |
| `find_cheapest_topup_region` | Evaluate all supported TopUpChart regions (`us`, `gb`, `eu`, `ca`, `au`, `sg`, `jp`) for a game pack, factoring in real regional platform eligibility and live FX rates. | `https://topupchart.com/games/<slug>` |

## Quickstart

### Run with `npx` (stdio, default)

```bash
npx -y @topupchart/mcp-server
```

### Run over Streamable HTTP

```bash
npx -y @topupchart/mcp-server --transport=http --port=3002
# MCP endpoint: http://127.0.0.1:3002/mcp
# Health check: http://127.0.0.1:3002/health
```

## Client Configuration

### Claude Desktop (`claude_desktop_config.json`)

```json
{
  "mcpServers": {
    "topupchart": {
      "command": "npx",
      "args": ["-y", "@topupchart/mcp-server"]
    }
  }
}
```

### Cursor (`.cursor/mcp.json`)

```json
{
  "mcpServers": {
    "topupchart": {
      "command": "npx",
      "args": ["-y", "@topupchart/mcp-server"]
    }
  }
}
```

### VS Code (`.vscode/mcp.json`)

```json
{
  "servers": {
    "topupchart": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "@topupchart/mcp-server"]
    }
  }
}
```

## Example Tool Calls

### 1. Compare Genshin Impact 6,480 Genesis Crystals with PayPal checkout fees

```json
{
  "tool": "compare_game_topup_rates",
  "arguments": {
    "game": "genshin-impact",
    "pack": "6480",
    "payment_method": "paypal",
    "currency": "EUR"
  }
}
```

### 2. Find cheapest supported region for Steam Wallet gift cards

```json
{
  "tool": "find_cheapest_topup_region",
  "arguments": {
    "game": "steam",
    "payment_method": "card"
  }
}
```

## Configuration Environment Variables

| Variable | Default | Description |
| :--- | :--- | :--- |
| `TOPUPCHART_BASE_URL` | `https://topupchart.com` | Base URL for live snapshot extraction |
| `TOPUPCHART_CACHE_TTL_MS` | `300000` (5 min) | In-memory cache TTL in milliseconds |
| `PORT` / `HOST` | `3002` / `127.0.0.1` | Listen address when using `--transport=http` |

## Development & Testing

```bash
npm run build
npm test          # Deterministic unit tests (offline)
npm run test:live # Live smoke tests against https://topupchart.com
```

## License

MIT — see [LICENSE](./LICENSE).
