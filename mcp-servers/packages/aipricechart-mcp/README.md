# `aipricechart-mcp`

[![Indexed on TensorBlock MCP Index](https://mcp-index.tensorblock.co/v1/servers/github-usoftglobal-skillflare-open-ecosystem-d61eabb8/badge.svg)](https://www.tensorblock.co/mcp/servers/github-usoftglobal-skillflare-open-ecosystem-d61eabb8)

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)

Official open-source Model Context Protocol (MCP) server for **[AIPriceChart](https://aipricechart.com)** — comparing live LLM API token rates (Direct APIs, AWS Bedrock, Google Vertex AI, Azure AI Foundry, OpenRouter +5.5% top-up fee), AI video/image/audio model prices, and flat-rate AI coding subscription break-even thresholds.

> **100% live data, zero synthetic rates:** Queries live verified model routes, subscription plans, and ECB FX rates directly from `https://aipricechart.com/` with canonical URL citations.

## Tools

| Tool | Description | Citation Output |
| :--- | :--- | :--- |
| `compare_ai_model_pricing` | Compare live cross-provider pricing for any indexed LLM (Claude, GPT, Gemini, DeepSeek, GLM, Qwen, Grok) or AIGC video/image/audio model (Seedance, Kling, Veo, Sora, FLUX, Nano Banana, ElevenLabs), normalized for workload ratio, prompt cache hit rate, gateway top-up fees, batch discounts, and FX currency. | `https://aipricechart.com/models/<slug>` |
| `compare_subscription_vs_api` | Model monthly flat-rate AI subscription seats (`claude`, `chatgpt`, `cursor`, `windsurf`, `gemini`, `deepseek`, etc.) against pay-as-you-go API costs for your turn volume, token profile, and cache hit rate — returning exact break-even turns/month. | `https://aipricechart.com/pricing/<slug>` |
| `list_ai_models_and_tools` | Browse or search live flagship AI models, subscription tools, and head-to-head comparison pages indexed on `aipricechart.com`. | `https://aipricechart.com/models` & `/llm` |

## Quickstart

### Run with `npx` (stdio, default)

```bash
npx -y aipricechart-mcp
```

### Run over Streamable HTTP

```bash
npx -y aipricechart-mcp --transport=http --port=3003
# MCP endpoint: http://127.0.0.1:3003/mcp
# Health check: http://127.0.0.1:3003/health
```

## Client Configuration

### Claude Desktop (`claude_desktop_config.json`)

```json
{
  "mcpServers": {
    "aipricechart": {
      "command": "npx",
      "args": ["-y", "aipricechart-mcp"]
    }
  }
}
```

### Cursor (`.cursor/mcp.json`)

```json
{
  "mcpServers": {
    "aipricechart": {
      "command": "npx",
      "args": ["-y", "aipricechart-mcp"]
    }
  }
}
```

### VS Code (`.vscode/mcp.json`)

```json
{
  "servers": {
    "aipricechart": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "aipricechart-mcp"]
    }
  }
}
```

## Example Tool Calls

### 1. Compare Claude Sonnet 5.5 across Direct API, Cloud, OpenRouter & Coding Plans

```json
{
  "tool": "compare_ai_model_pricing",
  "arguments": {
    "model": "claude-sonnet-5.5",
    "workload_ratio": "3:1",
    "cache_hit_pct": 40,
    "currency": "USD"
  }
}
```

### 2. Calculate Claude Pro ($20/mo) vs. Pay-As-You-Go API Break-Even

```json
{
  "tool": "compare_subscription_vs_api",
  "arguments": {
    "tool": "claude",
    "monthly_turns": 800,
    "input_tokens_per_turn": 20000,
    "output_tokens_per_turn": 1500,
    "cache_hit_pct": 50
  }
}
```

## Configuration Environment Variables

| Variable | Default | Description |
| :--- | :--- | :--- |
| `AIPRICECHART_BASE_URL` | `https://aipricechart.com` | Base URL for live catalog & model page extraction |
| `AIPRICECHART_CACHE_TTL_MS` | `300000` (5 min) | In-memory cache TTL in milliseconds |
| `PORT` / `HOST` | `3003` / `127.0.0.1` | Listen address when using `--transport=http` |

## Development & Testing

```bash
npm run build
npm test          # Deterministic unit tests (offline)
npm run test:live # Live smoke tests against https://aipricechart.com
```

## License

MIT — see [LICENSE](./LICENSE).
