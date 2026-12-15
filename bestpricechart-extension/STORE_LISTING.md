# Chrome Web Store & Microsoft Edge Add-ons Listing Copy

## Extension Name (<= 45 chars)
`BestPriceChart — Fair Price & Trap Checker`

## Short Description (<= 132 chars)
`See real USD fair-price bands and accessory/parts-only trap alerts on eBay & Amazon listings. Free, open-source, zero tracking.`

## Detailed Description

Stop overpaying or falling for "empty box", "battery only", and "replacement filter" listings on eBay and Amazon.

**BestPriceChart** adds a lightweight, unobtrusive fair-price badge to eBay and Amazon product pages so you immediately know whether a listing sits below, inside, or above the verified market price band.

### What It Does
- **Real USD Fair-Price Bands**: Compares the listing's landed price (asking price + shipping) against interquartile complete-unit price bands (Fair Low, Median, Fair High) across 798 tracked consumer product markets from `bestpricechart.com`.
- **Accessory & Parts-Only Trap Alerts**: Automatically flags common listing traps including `empty box`, `box only`, `battery only`, `charger only`, `replacement filter`, `case only`, `for parts`, and suspiciously low trap-floor prices.
- **Honest "No Match" & Sample-Size Gating**: If a product isn't tracked yet or has fewer than 10 complete main-unit listings, BestPriceChart explicitly tells you instead of guessing or fabricating a price range.
- **One-Click Verified Offers**: Open the full price distribution, pre-owned market median, and verified complete-unit offers on `bestpricechart.com` in one click.
- **Zero Tracking, MIT Open Source**: All listing matching happens locally in your browser against a cached public index. No personal data, cookies, or browsing history are ever collected or transmitted.

### Supported Pages
- `ebay.com/itm/*`
- `amazon.com/dp/*`, `amazon.com/*/dp/*`, `amazon.com/gp/product/*`

---

## Chrome Web Store Privacy & Permission Justifications (Reviewer Form)

### Single Purpose Description
Evaluate eBay and Amazon product listings locally against BestPriceChart's public USD fair-price band index and flag common accessory, replacement-part, or box-only listing traps.

### Permission Justifications
- **`storage`**: Used solely to cache BestPriceChart's public JSON price index (`https://bestpricechart.com/api/search-index`) locally for 30 minutes to minimize network calls and handle offline states cleanly.
- **Host permission (`https://bestpricechart.com/*`)**: Required so the Manifest V3 background service worker can fetch the public read-only JSON price index from `https://bestpricechart.com/api/search-index` without CORS restrictions. No other host permissions are requested.
- **Content scripts (`ebay.com/itm/*`, `amazon.com/dp/*`, `amazon.com/gp/product/*`)**: Reads visible product title, price, shipping, and condition text locally inside the tab and renders an isolated Shadow-DOM fair-price badge.

### Data Usage Certification
- Does this extension collect or transmit user data? **No.**
- Does this extension use remote code? **No.** All executable JavaScript is bundled locally in the submitted package.

## Category
`Shopping`

## Store Asset Checklist
- [x] `icons/icon16.png` (16x16 PNG)
- [x] `icons/icon48.png` (48x48 PNG)
- [x] `icons/icon128.png` (128x128 PNG)
- [ ] Promotional tile (440x280 PNG) — capture before store submission
- [ ] 1280x800 Screenshots (Fair Price badge, Overpriced drawer, Trap Warning drawer, Extension popup)
