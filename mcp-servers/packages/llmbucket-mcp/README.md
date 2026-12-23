# llmbucket-mcp

Official MIT-licensed Model Context Protocol (MCP) server for [LLMBucket](https://llmbucket.com) — live LLM API token pricing, prompt-caching cost math, and AI coding subscription comparisons.

## Quick Start

```bash
npx -y llmbucket-mcp
```

Or run as a Streamable HTTP server:

```bash
npx -y llmbucket-mcp --transport=http --port=3004
```

## Tools

- `search_llm_pricing` — Search live models, providers, and comparison guides from `llmbucket.com/llms.txt`.
- `calculate_token_budget` — Compute monthly LLM API spend with prompt-caching hit rates and batch discounts.
- `list_ai_coding_plans` — List verified AI coding subscription comparisons and calculators.
