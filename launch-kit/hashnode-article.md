# How We Built Zero-Hallucination Pricing MCP Servers & a Manifest V3 Chrome Extension (MIT)

*Subtitle: Connecting Claude Desktop, Cursor, VS Code, and Chrome to live cloud egress bills, consumer hardware fair-price bands, and post-fee game top-up rates — without API keys or synthetic fallback numbers.*

*Tags: `mcp`, `typescript`, `chrome-extension`, `finops`, `open-source`*

---

Most AI agent pricing demos break down the moment you test them on real purchasing decisions:

- Ask for a cloud cost estimate and the model quotes compute hourly rates while ignoring outbound bandwidth egress (`$0.09/GB` on AWS or `$0.11/GB` on GCP adds hundreds of dollars per month at 5 TB).
- Ask whether a used electronics listing is a good deal and the model compares a `"Box Only"` or `"Replacement Filter"` listing against complete-unit prices.
- Ask where to buy a game currency pack or gift card and the model quotes sticker prices before 2.5%–6.4% checkout gateway fees.

We open-sourced **`skillflare-open-ecosystem`** (MIT) to give both AI agents and browser users deterministic, verifiable answers backed by live public data from [BestPriceChart](https://bestpricechart.com), [CloudBillChart](https://cloudbillchart.com), and [TopUpChart](https://topupchart.com).

## Architecture Overview

The repository contains two standalone workspaces:

1. **`mcp-servers/`** — Three publish-ready TypeScript MCP packages (`@bestpricechart/mcp-server`, `@cloudbillchart/mcp-server`, `@topupchart/mcp-server`) using `@modelcontextprotocol/sdk`.
2. **`bestpricechart-extension/`** — A lightweight Manifest V3 Chrome/Edge extension that runs on eBay and Amazon product pages.

### Non-Negotiable Ground-Truth Rules

Across all four tools we enforced three strict engineering invariants:

1. **Live public endpoints only, never hardcoded price tables.**
   - BestPriceChart MCP & Chrome extension read `https://bestpricechart.com/api/search-index` (798 markets) and `/api/market-offers`.
   - CloudBillChart MCP reads `https://cloudbillchart.com/api/plans` (595 SKUs across 18 providers and 16 regions, 313 synced from live provider APIs).
   - TopUpChart MCP extracts the live catalog and 12-currency FX map directly from `https://topupchart.com/` (45 games/gift cards, 9 UID-only/official platforms).
2. **Honest withholding when sample size is thin.**
   - BestPriceChart requires at least 10 complete main-unit listings (`sampleSufficient === true`) before publishing an interquartile fair band. When a market falls below that bar, our tools return `fairBandUsd: null` (`INSUFFICIENT_SAMPLE`) instead of fabricating a guess.
3. **Every answer returns canonical citations.**
   - Agents always receive exact deep links (`/prices/<slug>`, `/instances/<id>`, `/specs/<spec>`, `/games/<slug>`) so users can verify the underlying tables in one click.

## Highlight 1: Real Cloud Egress Modeling via MCP

Using `estimate_monthly_cloud_bill` from `@cloudbillchart/mcp-server` on a `4 vCPU / 8 GB RAM / 80 GB disk / 5 TB egress` workload in `us-east` (snapshot `2026-12-15`):

| Provider | Matched SKU | Monthly Total (USD) | Egress Component |
| :--- | :--- | ---: | ---: |
| Netcup | `VPS-1000-G11` | $7.50 | $0.00 |
| OVHcloud | `VPS-2` | $8.78 | $0.00 |
| Contabo | `VPS-20` | $10.45 | $0.00 |
| Google Cloud | Matching 4 vCPU / 8 GB | $683.88 | Dominated by outbound egress |

Because the MCP server supports both `stdio` and stateless `StreamableHTTPServerTransport` (`--transport=http`), teams can run it locally via `npx -y @cloudbillchart/mcp-server` or host it internally for FinOps workflows.

## Highlight 2: Privacy-First Manifest V3 Extension with Shadow DOM

For browser shoppers on eBay and Amazon, our Manifest V3 extension follows a minimal-privilege design:

- **Permissions**: Only `storage` + `host_permissions` limited strictly to `https://bestpricechart.com/*`.
- **Zero CORS hacks**: The background service worker fetches and caches the public search index locally for 30 minutes (`chrome.storage.local`), falling back cleanly to an offline state if unreachable.
- **Shadow DOM UI**: The floating badge and expandable fair-price drawer mount inside a closed/isolated Shadow Root so marketplace CSS never breaks layout and extension styles never leak onto the page.
- **Zero telemetry**: No browsing history, listing URLs, or personal identifiers are ever transmitted off-device.

## Running & Contributing

Both workspaces ship with strict TypeScript typechecking, deterministic unit tests, and live smoke / zip packaging checks:

```bash
# Test all 3 MCP servers (offline unit + live production smoke tests)
cd mcp-servers && npm install && npm test && npm run test:live

# Build, test, and package the Chrome/Edge extension zip
cd ../bestpricechart-extension && npm install && npm test
```

Explore the source code, `smithery.yaml` configs, and MIT license at `https://github.com/<GITHUB_ORG>/skillflare-open-ecosystem`.
