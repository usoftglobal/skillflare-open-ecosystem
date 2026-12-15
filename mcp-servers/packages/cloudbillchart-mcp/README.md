# `@cloudbillchart/mcp-server`

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)

Official open-source Model Context Protocol (MCP) server for **[CloudBillChart](https://cloudbillchart.com)** — letting AI coding assistants and FinOps agents query real cloud server, VPS, and outbound bandwidth egress bills across **18 cloud providers** and **16 global regions**.

> **100% live catalog data, zero fabricated pricing:** Reads directly from `https://cloudbillchart.com/api/plans` (595 tracked SKUs including live API pricing from AWS, Azure, Vultr, Linode, and Oracle Cloud, plus verified provider rate cards).

## Tools

| Tool | Description | Citation Output |
| :--- | :--- | :--- |
| `compare_cloud_vps` | Filter and rank real cloud/VPS/bare-metal plans by vCPU, RAM, disk, region, CPU architecture (`x86`/`arm64`), OS, billing term, and outbound egress TB. | `https://cloudbillchart.com/instances/<id>` & `/specs/<spec>` |
| `estimate_monthly_cloud_bill` | Compute an itemized monthly & annual USD bill (compute, Windows addon, extra block storage, optional backups, egress overage, IPv4, optional managed Postgres) across providers and quantify exact savings vs hyperscalers. | `https://cloudbillchart.com/instances/<id>` & `/calculators/egress-calculator` |

## Quickstart

### Run with `npx` (stdio, default)

```bash
npx -y @cloudbillchart/mcp-server
```

### Run over Streamable HTTP

```bash
npx -y @cloudbillchart/mcp-server --transport=http --port=3001
# MCP endpoint: http://127.0.0.1:3001/mcp
# Health check: http://127.0.0.1:3001/health
```

## Client Configuration

### Claude Desktop (`claude_desktop_config.json`)

```json
{
  "mcpServers": {
    "cloudbillchart": {
      "command": "npx",
      "args": ["-y", "@cloudbillchart/mcp-server"]
    }
  }
}
```

### Cursor (`.cursor/mcp.json`)

```json
{
  "mcpServers": {
    "cloudbillchart": {
      "command": "npx",
      "args": ["-y", "@cloudbillchart/mcp-server"]
    }
  }
}
```

### VS Code (`.vscode/mcp.json`)

```json
{
  "servers": {
    "cloudbillchart": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "@cloudbillchart/mcp-server"]
    }
  }
}
```

## Example Tool Calls

### 1. Compare 4 vCPU / 8 GB RAM servers in `us-east` with 5 TB egress

```json
{
  "tool": "compare_cloud_vps",
  "arguments": {
    "min_vcpu": 4,
    "min_ram_gb": 8,
    "region": "us-east",
    "egress_tb": 5,
    "limit": 5
  }
}
```

### 2. Estimate a 3-node production workload with 10 TB egress & extra storage

```json
{
  "tool": "estimate_monthly_cloud_bill",
  "arguments": {
    "vcpu": 4,
    "ram_gb": 16,
    "storage_gb": 200,
    "egress_tb": 10,
    "node_count": 3,
    "region": "eu-frankfurt",
    "include_managed_postgres": true
  }
}
```

## Configuration Environment Variables

| Variable | Default | Description |
| :--- | :--- | :--- |
| `CLOUDBILLCHART_BASE_URL` | `https://cloudbillchart.com` | Base URL for public plans endpoint |
| `CLOUDBILLCHART_CACHE_TTL_MS` | `300000` (5 min) | In-memory cache TTL in milliseconds |
| `PORT` / `HOST` | `3001` / `127.0.0.1` | Listen address when using `--transport=http` |

## Development & Testing

```bash
npm run build
npm test          # Deterministic unit tests (offline)
npm run test:live # Live smoke tests against https://cloudbillchart.com
```

## License

MIT — see [LICENSE](./LICENSE).
