# Awesome List Pull Request Templates

> Replace `<GITHUB_ORG>` with the published GitHub organization or username before opening PRs.

---

## 1. `punkpeye/awesome-mcp-servers` (and `wong2/awesome-mcp-servers` / `appcypher/awesome-mcp-servers`)

### PR Title
`Add BestPriceChart, CloudBillChart, and TopUpChart MIT MCP servers (live pricing & cost calculators)`

### Category Placement
- `@bestpricechart/mcp-server` -> **Finance & Fintech** or **Search / E-Commerce Data**
- `@cloudbillchart/mcp-server` -> **Cloud Platforms** or **Developer Tools**
- `@topupchart/mcp-server` -> **Gaming** or **Finance & Price Comparison**

### Exact Markdown Entries (copy matching repository conventions)

```markdown
- [@bestpricechart/mcp-server](https://github.com/<GITHUB_ORG>/skillflare-open-ecosystem/tree/main/mcp-servers/packages/bestpricechart-mcp) 📇 ☁️ - Query live USD fair product price bands (798 markets), detect accessory/parts/box-only listing traps, and retrieve category price benchmarks from BestPriceChart (MIT).
- [@cloudbillchart/mcp-server](https://github.com/<GITHUB_ORG>/skillflare-open-ecosystem/tree/main/mcp-servers/packages/cloudbillchart-mcp) 📇 ☁️ - Compare live cloud server, VPS, and outbound bandwidth egress bills across 18 providers and 16 regions (595 SKUs) from CloudBillChart (MIT).
- [@topupchart/mcp-server](https://github.com/<GITHUB_ORG>/skillflare-open-ecosystem/tree/main/mcp-servers/packages/topupchart-mcp) 📇 ☁️ - Compare post-fee UID-only game top-up and digital gift card rates across 45 games, 9 platforms, and 7 regions from TopUpChart (MIT).
```

*(Note: adjust emoji legends such as `📇` TypeScript / `☁️` Cloud-backed / `🏠` Local stdio to match each target repository's exact README legend before opening the PR.)*

### PR Description

```markdown
### Summary

Adds three MIT-licensed TypeScript MCP servers (built on the official `@modelcontextprotocol/sdk` with both `stdio` and Streamable HTTP transports, `smithery.yaml`, unit tests, and live smoke tests):

1. **`@bestpricechart/mcp-server`** — Exposes `search_fair_price`, `check_listing_trap`, and `get_category_price_band` backed by live JSON endpoints on `bestpricechart.com` (798 consumer product markets; fair bands are withheld when fewer than 10 complete main-unit listings exist).
2. **`@cloudbillchart/mcp-server`** — Exposes `compare_cloud_vps` and `estimate_monthly_cloud_bill` backed by `cloudbillchart.com/api/plans` (595 SKUs across 18 providers and 16 regions, including compute, regional pricing, extra block storage, IPv4, and outbound bandwidth egress overage).
3. **`@topupchart/mcp-server`** — Exposes `compare_game_topup_rates` and `find_cheapest_topup_region` backed by live rates and checkout fee schedules on `topupchart.com` (45 games/gift cards, 9 platforms, strictly UID-only / official redeemable codes, live FX conversion).

### Verification Checklist
- [x] MIT licensed open-source TypeScript source code
- [x] Runs via `npx -y @<pkg>/mcp-server` (no API keys required)
- [x] Read-only MCP tool annotations (`readOnlyHint: true`, `destructiveHint: false`)
- [x] Unit tests and live MCP client-server smoke tests pass
- [x] Includes Claude Desktop, Cursor, and VS Code configuration examples
```

---

## 2. `awesome-calculators` / FinOps & Open-Source Utility Lists

### Entry (CloudBillChart MCP & Calculator)
```markdown
- [CloudBillChart MCP Server](https://github.com/<GITHUB_ORG>/skillflare-open-ecosystem/tree/main/mcp-servers/packages/cloudbillchart-mcp) - Open-source MIT MCP server & CLI calculating true monthly cloud VPS, storage, IPv4, and outbound egress bills across 18 providers (595 SKUs).
```

### Entry (BestPriceChart Extension & MCP)
```markdown
- [BestPriceChart Fair-Price Extension & MCP](https://github.com/<GITHUB_ORG>/skillflare-open-ecosystem) - MIT-licensed Manifest V3 Chrome/Edge extension and MCP server for checking eBay/Amazon listings against interquartile USD fair-price bands and accessory/parts-only traps.
```
