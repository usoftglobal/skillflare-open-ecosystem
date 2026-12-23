# htstariff-mcp

Official MIT-licensed Model Context Protocol (MCP) server for [HTSTariff](https://htstariff.com) — US import landed cost math, CBP FY2027 MPF & HMF calculations, and EU July 2026 small-parcel duty estimation.

## Quick Start

```bash
npx -y htstariff-mcp
```

## Tools

- `calculate_us_landed_cost` — Total US import landed cost with MFN, Section 301/232/reciprocal tariffs, CBP FY2027 MPF, and HMF.
- `calculate_mpf_hmf` — Formal/informal CBP FY2027 MPF & ocean HMF breakdown.
- `calculate_eu_small_parcel_duty` — EU July 1, 2026 €3/item small-parcel duty + destination IOSS VAT.
