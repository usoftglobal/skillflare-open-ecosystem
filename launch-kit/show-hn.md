# Show HN Submission Template

> Replace `<GITHUB_ORG>` with the published GitHub URL before posting. Keep tone understated, direct, and technical (HN penalizes promotional language).

## Title (<= 80 chars)
`Show HN: Three MIT MCP servers + MV3 extension for real hardware/cloud pricing`

*(Alternative narrower title if launching MCP servers first: `Show HN: MIT MCP servers for live cloud egress, fair used prices, and top-up fees`)*

## URL
`https://github.com/<GITHUB_ORG>/skillflare-open-ecosystem`

## First Comment (Maker Technical Notes)

Hi HN — I open-sourced (MIT) a small monorepo of three TypeScript MCP servers and a Manifest V3 Chrome/Edge extension that expose live pricing data from three reference sites we maintain (`bestpricechart.com`, `cloudbillchart.com`, and `topupchart.com`).

Why build MCP servers + an extension instead of just web pages?

1. **LLMs are notoriously bad at current SKU pricing and hidden fees.** Ask a coding assistant what a 4 vCPU / 8 GB / 5 TB egress deployment costs across providers and it either hallucinates outdated AWS rates or forgets outbound bandwidth completely. On our live `cloudbillchart.com/api/plans` snapshot (595 SKUs across 18 providers, 313 synced from live provider APIs), a 4 vCPU / 8 GB / 80 GB disk / 5 TB egress setup in `us-east` ranges from `$7.50/mo` (Netcup VPS-1000-G11, `$0` egress) to `$683.88/mo` on Google Cloud once egress overage kicks in.
2. **Used/marketplace listings are full of accessory traps.** Searching eBay or Amazon for a Meta Quest 3 or Fluval FX6 surfaces "$35 empty box only", "replacement filter pack", or "for parts" listings right alongside real units. `@bestpricechart/mcp-server` and the Chrome/Edge extension combine deterministic title trap rules with interquartile USD fair-price bands across 798 tracked markets (e.g., Meta Quest 3 fair band `$304.73–$466.50`, median `$396.22` across 14 complete units, 6 traps filtered). When a market has fewer than 10 complete units (like Fluval FX6 right now), both the MCP server and extension explicitly return "sample insufficient / fair band withheld" instead of inventing a range.
3. **Game top-up sticker discounts often disappear after payment gateway fees.** `@topupchart/mcp-server` calculates real post-fee totals (Card, PayPal, Apple Pay, Razer Gold) across 45 games/gift cards and 9 UID-only/official platforms with live FX conversion.

Implementation notes:
- Built on `@modelcontextprotocol/sdk` (`registerTool` with `readOnlyHint: true`), supporting both `stdio` (`npx -y @cloudbillchart/mcp-server`) and stateless Streamable HTTP (`--transport=http`).
- Zero API keys required; 5-minute in-memory TTL cache per server.
- The Chrome/Edge extension uses Manifest V3, Shadow DOM CSS isolation, only requests `storage` + `https://bestpricechart.com/*` host permission, and collects zero personal data or browsing history.
- Unit tests + live MCP client-server smoke tests are included in the repo.

Happy to answer questions about the pricing math, accessory-trap filtering edge cases (e.g. not flagging "Nikon D850 Body Only" as a trap!), or MV3 Shadow DOM packaging.
