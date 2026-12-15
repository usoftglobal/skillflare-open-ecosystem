# BestPriceChart Chrome & Edge Extension (Manifest V3)

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)

Free, open-source Manifest V3 extension for Google Chrome and Microsoft Edge that evaluates eBay and Amazon product listings against real USD fair-price bands from **[BestPriceChart](https://bestpricechart.com)** and flags common accessory/parts-only traps — with **zero personal data collection**.

## Features

- **Automatic eBay & Amazon Parsing (`src/parser.ts`)**: Extracts listing title, USD asking price, shipping cost, and condition cleanly while rejecting non-USD currencies so foreign listings are never miscompared.
- **Accessory & Parts Trap Detection (`src/evaluator.ts`)**: Flags `empty box`, `box only`, `battery only`, `charger only`, `replacement filter`, `case only`, `for parts`, and suspiciously low trap-floor prices (while preserving valid DSLR `"Body Only"` camera listings).
- **Live Fair-Price Bands via MV3 Background Worker (`src/background.ts`)**: Fetches `https://bestpricechart.com/api/search-index` with 30-minute `chrome.storage.local` caching and clean stale/offline fallback. Never fabricates price bands for unmatched or `< 10` sample products.
- **CSS-Isolated Shadow-DOM Widget (`src/content.ts`)**: Restrained bottom-right pill + expandable drawer (light & dark mode aware) with 1-click link to verified complete-unit offers on `https://bestpricechart.com/prices/<slug>?utm_source=chrome_ext&utm_medium=extension`.

## Local Development & Packaging

```bash
npm install
npm run build   # Outputs dist/ and release/bestpricechart-extension-v1.0.0.zip
npm test        # Runs typecheck, build, parser tests, evaluator tests, and zip verification
```

### Load Unpacked in Chrome or Edge

1. Run `npm run build`.
2. Open `chrome://extensions` (or `edge://extensions`) and enable **Developer mode**.
3. Click **Load unpacked** and select `bestpricechart-extension/dist`.
4. Open any eBay (`/itm/...`) or Amazon (`/dp/...`) product listing.

## Privacy & Store Docs

- Privacy policy: [PRIVACY.md](./PRIVACY.md)
- Chrome Web Store & Edge Add-ons listing copy: [STORE_LISTING.md](./STORE_LISTING.md)

## License

MIT — see [LICENSE](./LICENSE).
