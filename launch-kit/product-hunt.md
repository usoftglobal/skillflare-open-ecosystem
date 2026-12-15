# Product Hunt Launch Template

> Replace `<GITHUB_ORG>` and `<CHROME_WEB_STORE_URL>` after publishing.

## Product Name
BestPriceChart Extension & Open Pricing MCP Suite

## Tagline (<= 60 chars)
`Live fair-price bands & cloud egress math for Chrome and AI`

## Short Description (<= 260 chars)
Open-source (MIT) Chrome/Edge extension and 3 MCP servers that bring real USD fair-price bands, accessory-trap alerts, cloud VPS/egress cost breakdowns, and post-fee game top-up math straight into your browser, Claude Desktop, Cursor, and VS Code.

## Topics
`Developer Tools`, `Open Source`, `Chrome Extensions`, `Artificial Intelligence`, `Productivity`

## Maker First Comment

Hey Product Hunt!

We built and open-sourced (MIT) two complementary tools for people (and AI agents) tired of guessing whether a price is actually fair:

1. **BestPriceChart Free Chrome/Edge Extension (Manifest V3)**
   - Works automatically on eBay and Amazon product pages.
   - Checks the listing title for common traps (`box only`, `battery only`, `replacement filter`, `for parts`).
   - Compares the asking price against real interquartile USD fair-price bands from `bestpricechart.com` (798 tracked markets, 475 with >=10 complete-unit samples).
   - If a product isn't tracked or lacks enough complete-unit samples, it tells you honestly — never guesses a price band.
   - Zero tracking, zero telemetry, zero login required.

2. **Three MIT MCP Servers for Claude Desktop, Cursor & VS Code (`npx`)**
   - `@bestpricechart/mcp-server`: `search_fair_price`, `check_listing_trap`, `get_category_price_band`
   - `@cloudbillchart/mcp-server`: `compare_cloud_vps`, `estimate_monthly_cloud_bill` (595 SKUs across 18 providers & 16 regions including outbound bandwidth egress)
   - `@topupchart/mcp-server`: `compare_game_topup_rates`, `find_cheapest_topup_region` (45 games/gift cards, post-fee checkout math across UID-only platforms)

Everything is MIT-licensed, tested with automated unit + live smoke tests, and requires no API keys. We'd love your feedback on which marketplaces, cloud regions, or MCP tools you'd like supported next!

## Launch Asset Checklist
- [ ] Extension icon (128x128 PNG generated from brand logo)
- [ ] Screenshot 1: Chrome extension Shadow-DOM badge on an eBay listing showing Fair Price Band + delta
- [ ] Screenshot 2: Chrome extension Trap Warning drawer flagging an empty-box / battery-only listing
- [ ] Screenshot 3: Claude Desktop / Cursor calling `estimate_monthly_cloud_bill` with live 5 TB egress breakdown
- [ ] Screenshot 4: Claude Desktop / Cursor calling `search_fair_price` and `compare_game_topup_rates`
- [ ] Public GitHub repo live at `https://github.com/<GITHUB_ORG>/skillflare-open-ecosystem`
- [ ] All 3 npm packages published and verified with `npx -y`
- [ ] Chrome Web Store listing approved
