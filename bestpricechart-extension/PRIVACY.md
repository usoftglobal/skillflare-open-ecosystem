# Privacy Policy — BestPriceChart Browser Extension

**Effective Date:** December 15, 2026  
**License:** MIT (Open Source)

## Short Summary

**BestPriceChart does not collect, store, sell, or transmit any personal data or browsing history.**

## What the Extension Accesses and Why

1. **Product Page Content (`ebay.com/itm/*` and `amazon.com/dp/*`, `/gp/product/*`)**
   - The content script reads the visible product title, listed USD price, shipping text, and condition label locally inside your browser tab solely to match the item against BestPriceChart's public fair-price index and check for accessory/parts-only trap wording.
   - **Nothing from the product page is ever sent to BestPriceChart servers or any third party.** All matching and trap evaluation happens 100% locally in your browser.

2. **Network Requests (`https://bestpricechart.com/api/search-index`)**
   - The background service worker makes a single anonymous `GET` request to `https://bestpricechart.com/api/search-index` (cached locally in `chrome.storage.local` for 30 minutes) to download the public catalog of verified USD fair-price bands.
   - No user ID, cookie, browsing URL, search query, or marketplace item ID is attached to that request.

3. **Local Browser Storage (`storage` permission)**
   - Used exclusively to cache the public price index snapshot (`bpc_search_index_v1`) locally so page evaluations stay fast and resilient when offline.

4. **Outbound Links**
   - Clicking **"View Verified Offers"** opens `https://bestpricechart.com/prices/<slug>?utm_source=chrome_ext&utm_medium=extension` in a new tab. Standard web navigation rules apply once you visit `bestpricechart.com`.

## What We Never Do

- No accounts, logins, or personal identifiers
- No background analytics, crash telemetry, or third-party trackers
- No reading or modifying unrelated websites (host permissions are limited strictly to `https://bestpricechart.com/*`)
- No affiliate link hijacking or silent checkout injection

## Open-Source Verification

The entire source code is MIT-licensed and inspectable in this repository. For questions or privacy concerns, open an issue in the repository or visit [bestpricechart.com](https://bestpricechart.com).
