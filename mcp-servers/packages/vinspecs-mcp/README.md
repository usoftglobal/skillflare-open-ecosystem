# vinspecs-mcp

Official MIT-licensed Model Context Protocol (MCP) server for [VinSpecsCheck](https://vinspecscheck.com) — ISO 3779 VIN check-digit validation, official US NHTSA vPIC vehicle spec decoding, and NHTSA safety recall lookups.

## Quick Start

```bash
npx -y vinspecs-mcp
```

## Tools

- `validate_vin_check_digit` — Offline ISO 3779 check-digit validation.
- `decode_vin_specs` — Decode official US vehicle specifications via NHTSA vPIC.
- `lookup_nhtsa_recalls` — Query open NHTSA safety recalls and Do-Not-Drive alerts.
