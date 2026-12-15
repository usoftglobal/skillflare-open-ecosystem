# Skillflare MCP Server Monorepo

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)

Four standalone, MIT-licensed Model Context Protocol (MCP) servers providing AI agents with real, verifiable pricing intelligence across AI models & coding plans, consumer hardware, cloud infrastructure, and digital game top-ups.

## Packages

1. **[`aipricechart-mcp`](./packages/aipricechart-mcp)** (`aipricechart-mcp`)
   - Live LLM API token pricing (Direct API, AWS Bedrock, Vertex AI, Azure, OpenRouter +5.5% fee, Batch -50%), AI video/image/audio per-unit pricing, and flat-rate AI coding subscription break-even calculations from `https://aipricechart.com`.
2. **[`bestpricechart-mcp`](./packages/bestpricechart-mcp)** (`bestpricechart-mcp`)
   - Live USD fair price bands (interquartile Q1–Q3 & median), accessory/parts-only listing trap checks, and sector price benchmarks from `https://bestpricechart.com`.
3. **[`cloudbillchart-mcp`](./packages/cloudbillchart-mcp)** (`cloudbillchart-mcp`)
   - Live cloud server, VPS, bare-metal, and outbound bandwidth egress bill modeling across 18 providers & 16 regions from `https://cloudbillchart.com`.
4. **[`topupchart-mcp`](./packages/topupchart-mcp)** (`topupchart-mcp`)
   - Live post-fee game top-up and gift card rate comparisons across UID-only platforms and supported regions from `https://topupchart.com`.

## Architecture Principles

- **Zero fabricated pricing**: Every package fetches live public snapshot data with a configurable in-memory TTL cache (default 5 minutes). If a product/game has no match or insufficient complete-unit samples (`< 10` on BestPriceChart), the tool explicitly returns `null` / withheld status instead of guessing.
- **Dual transport**: Every server binary defaults to `stdio` for zero-config `npx` integration in Claude Desktop, Cursor, Windsurf, VS Code, and Antigravity, and supports stateless Streamable HTTP via `--transport=http --port=<port>` (plus `GET /health`).
- **Read-only tool annotations**: Every MCP tool declares `readOnlyHint: true`, `destructiveHint: false`, `idempotentHint: true`.
- **Canonical citations**: Every response includes canonical web URLs so agents can cite verifiable human-readable tables.

## Workspace Commands

```bash
npm install
npm run typecheck  # Strict TypeScript checks across src + tests
npm run build      # Compiles dist/ for all 3 packages
npm test           # Offline deterministic unit tests
npm run test:live  # Live MCP Client-Server smoke tests against production domains
```

## Publishing Checklist (Maintainers)

Before running `npm publish --access public` inside each package directory:
1. Run `npm run typecheck && npm test && npm run test:live` from `mcp-servers/`.
2. Verify `npm pack --dry-run` in each package only includes `dist/`, `README.md`, `LICENSE`, `smithery.yaml`, and `package.json`.
3. Publish each package and register the GitHub repo + `smithery.yaml` on Smithery, Glama, and PulseMCP.
