---
title: "Giving AI Agents Live Pricing Ground Truth: Building Three MIT MCP Servers in TypeScript"
published: false
description: "How we built three open-source Model Context Protocol (MCP) servers for live cloud egress bills, consumer hardware fair-price bands, and post-fee game top-up rates — with zero fabricated data."
tags: mcp, typescript, opensource, webdev
canonical_url: https://bestpricechart.com
---

When you ask an AI coding assistant *"What is the cheapest 4 vCPU / 8 GB RAM server in US East if I push 5 TB of outbound bandwidth per month?"* or *"Is $39 for a Meta Quest 3 listing on eBay legit?"*, general-purpose LLMs run into two structural problems:

1. **Stale or hallucinated numbers** — training weights don't reflect current cloud rate cards, regional egress pricing, or live secondhand market bands.
2. **Missing domain traps** — a $39 Meta Quest 3 listing is almost certainly an empty retail box or carrying case, and a cloud VM that looks cheap on hourly compute can explode to $680+/month once outbound bandwidth egress is billed.

To solve this cleanly for Claude Desktop, Cursor, VS Code, and Windsurf, we open-sourced three MIT-licensed TypeScript MCP servers in a single monorepo: [`skillflare-open-ecosystem`](https://github.com/<GITHUB_ORG>/skillflare-open-ecosystem).

## What Each MCP Server Does

### 1. `@cloudbillchart/mcp-server` (Cloud VPS & Egress FinOps)
Reads live JSON from [`cloudbillchart.com/api/plans`](https://cloudbillchart.com/api/plans) (595 SKUs across 18 providers and 16 regions, including 313 SKUs synced directly from live AWS, Azure, Vultr, Linode, and Oracle Cloud APIs).

- **`compare_cloud_vps`**: Filters and ranks SKUs by vCPU, RAM, disk, region, CPU architecture (`x86` / `arm64`), OS, billing term (`on-demand` / `1yr` / `3yr`), IPv4, and outbound egress TB.
- **`estimate_monthly_cloud_bill`**: Picks the lowest-cost matching SKU per provider, computes an itemized monthly & annual USD bill (compute, Windows addon, extra block storage, optional backups, egress overage, IPv4, optional managed Postgres), and reports savings against hyperscalers.

For a real 4 vCPU / 8 GB RAM / 80 GB disk / 5 TB egress workload in `us-east` (snapshot `2026-12-15`):
- **Netcup `VPS-1000-G11`**: `$7.50/mo` (`$0` egress)
- **OVHcloud `VPS-2`**: `$8.78/mo` (`$0` egress)
- **Contabo `VPS-20`**: `$10.45/mo` (`$0` egress)
- **Google Cloud**: `$683.88/mo` (driven primarily by outbound egress overage)

### 2. `@bestpricechart/mcp-server` (Fair Price Bands & Accessory-Trap Detection)
Reads live JSON from [`bestpricechart.com/api/search-index`](https://bestpricechart.com/api/search-index) (798 product markets) and `/api/market-offers`.

- **`search_fair_price`**: Returns interquartile USD fair bands (`fairLow`, `median`, `fairHigh`), complete-unit sample counts, trap counts, and optional verified listings.
- **`check_listing_trap`**: Runs deterministic title trap rules (empty box, for-parts, battery/charger-only, replacement filter, carrying case — with explicit exemptions so valid DSLR `"Body Only"` camera listings don't false-positive) plus price-floor checks against observed `trapMinPrice`.
- **`get_category_price_band`**: Aggregates sector/category statistics (e.g. Consumer Electronics: 104 markets, median-of-medians `$109.38`).

Crucial design rule: **we never fabricate a price band**. If a market has fewer than 10 complete main-unit listings (`sampleSufficient: false`), the tool explicitly returns `fairBandUsd: null` and explains why.

### 3. `@topupchart/mcp-server` (Post-Fee Game Top-Up & Gift Card Rates)
Extracts live pack prices, payment gateway fee schedules (Card, PayPal, Apple Pay, Razer Gold), and 12-currency FX rates directly from [`topupchart.com`](https://topupchart.com/) (45 games/gift cards, 9 platforms, strictly UID-only or official digital codes).

- **`compare_game_topup_rates`**: Computes true out-of-pocket USD and local-currency totals after checkout fees (for example, Genshin Impact `6,480 + 1,600` Genesis Crystals: `$99.99` Official Store vs `$85.88` on LootBar after card fee, saving `$14.11`).
- **`find_cheapest_topup_region`**: Evaluates supported regions (`us`, `gb`, `eu`, `ca`, `au`, `sg`, `jp`) respecting platform regional eligibility and live FX conversion.

## Engineering Details Worth Sharing

1. **Modern `registerTool` + Read-Only Annotations**: Using `@modelcontextprotocol/sdk` v1.32+, every tool registers explicit Zod schemas and `{ readOnlyHint: true, destructiveHint: false, idempotentHint: true }` annotations so clients can trust read-only lookups cleanly.
2. **Dual Transport (`stdio` + Streamable HTTP)**: Each package runs over `stdio` by default for `npx -y @cloudbillchart/mcp-server`, and switches to stateless `StreamableHTTPServerTransport` via `--transport=http --port=3001` (with `GET /health`) for remote hosting.
3. **In-Memory Protocol Testing**: Every server ships with offline deterministic unit tests AND live smoke tests using `InMemoryTransport.createLinkedPair()` and the official MCP `Client` class — verifying the full JSON-RPC `listTools` + `callTool` handshake against live production endpoints.

## Try It Locally (No API Key Required)

Add any of the three servers to Claude Desktop or Cursor:

```json
{
  "mcpServers": {
    "bestpricechart": {
      "command": "npx",
      "args": ["-y", "@bestpricechart/mcp-server"]
    },
    "cloudbillchart": {
      "command": "npx",
      "args": ["-y", "@cloudbillchart/mcp-server"]
    },
    "topupchart": {
      "command": "npx",
      "args": ["-y", "@topupchart/mcp-server"]
    }
  }
}
```

We also bundled a free, zero-tracking Manifest V3 Chrome/Edge extension for BestPriceChart in the same repository. Full MIT source code: [skillflare-open-ecosystem](https://github.com/<GITHUB_ORG>/skillflare-open-ecosystem).
