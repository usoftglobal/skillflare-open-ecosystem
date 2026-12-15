import type { ListingCondition, Marketplace, ParsedListing } from "./types.js";

export interface ElementLike {
  textContent: string | null;
  getAttribute?(name: string): string | null;
}

export interface DocumentLike {
  title?: string;
  querySelector(selector: string): ElementLike | null;
  querySelectorAll?(selector: string): Iterable<ElementLike>;
}

export interface ParsedCurrencyAmount {
  amountUsd: number | null;
  currency: string;
  isUsd: boolean;
}

const NON_USD_PREFIXES: Array<{ pattern: RegExp; currency: string }> = [
  { pattern: /(?:^|\s)(?:C\s*\$|CA\s*\$|CAD)\s*[\d,.]+/i, currency: "CAD" },
  { pattern: /(?:^|\s)(?:AU\s*\$|A\s*\$|AUD)\s*[\d,.]+/i, currency: "AUD" },
  { pattern: /(?:^|\s)(?:NZ\s*\$|NZD)\s*[\d,.]+/i, currency: "NZD" },
  { pattern: /(?:^|\s)(?:HK\s*\$|HKD)\s*[\d,.]+/i, currency: "HKD" },
  { pattern: /(?:^|\s)(?:S\s*\$|SGD)\s*[\d,.]+/i, currency: "SGD" },
  { pattern: /(?:£|GBP)/i, currency: "GBP" },
  { pattern: /(?:€|EUR)/i, currency: "EUR" },
  { pattern: /(?:¥|JPY|CNY|RMB)/i, currency: "JPY" },
  { pattern: /(?:CHF)/i, currency: "CHF" },
  { pattern: /(?:₹|INR)/i, currency: "INR" },
];

export function detectMarketplace(url: string): Marketplace {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();
    if (host === "ebay.com" || host.endsWith(".ebay.com")) return "ebay";
    if (host === "amazon.com" || host.endsWith(".amazon.com")) return "amazon";
  } catch {
    // ignore invalid URL
  }
  return "unknown";
}

export function extractItemId(url: string, marketplace: Marketplace): string | null {
  if (marketplace === "ebay") {
    const match = url.match(/\/itm\/(?:[^/?#]+\/)?(\d{8,16})/);
    return match?.[1] ?? null;
  }
  if (marketplace === "amazon") {
    const match = url.match(/\/(?:dp|gp\/product)\/([A-Z0-9]{10})(?:[/?#]|$)/i);
    return match?.[1]?.toUpperCase() ?? null;
  }
  return null;
}

export function parseUsdPrice(raw: string | null | undefined): ParsedCurrencyAmount {
  if (!raw) return { amountUsd: null, currency: "UNKNOWN", isUsd: false };
  const cleaned = raw.replace(/\s+/g, " ").trim();
  if (!cleaned) return { amountUsd: null, currency: "UNKNOWN", isUsd: false };

  for (const { pattern, currency } of NON_USD_PREFIXES) {
    if (pattern.test(cleaned)) {
      return { amountUsd: null, currency, isUsd: false };
    }
  }

  const usdMatch = cleaned.match(/(?:US\s*\$|USD\s*\$?|\$)\s*(\d{1,3}(?:,\d{3})*(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?)/i);
  if (usdMatch) {
    const value = Number(usdMatch[1].replace(/,/g, ""));
    if (Number.isFinite(value) && value > 0) {
      return { amountUsd: Math.round(value * 100) / 100, currency: "USD", isUsd: true };
    }
  }

  // Fallback for numeric `content` attribute on `[itemprop="price"]`
  if (/^\d+(?:\.\d{1,2})?$/.test(cleaned)) {
    const value = Number(cleaned);
    if (Number.isFinite(value) && value > 0) {
      return { amountUsd: Math.round(value * 100) / 100, currency: "USD", isUsd: true };
    }
  }

  return { amountUsd: null, currency: "UNKNOWN", isUsd: false };
}

export function parseShippingUsd(raw: string | null | undefined): number {
  if (!raw) return 0;
  const text = raw.replace(/\s+/g, " ").trim();
  if (!text) return 0;
  if (/\bfree\b/i.test(text)) return 0;
  const parsed = parseUsdPrice(text);
  return parsed.isUsd && parsed.amountUsd != null ? parsed.amountUsd : 0;
}

export function normalizeCondition(raw: string | null | undefined, title = ""): ListingCondition {
  const hay = `${raw ?? ""} ${title}`.toLowerCase();
  if (/\b(open[- ]box|like new)\b/.test(hay)) return "open-box";
  if (/\b(refurbished|renewed|certified refurbished|reconditioned)\b/.test(hay)) return "refurbished";
  if (/\b(brand new|new with tags|new in box|factory sealed|\bnew\b)\b/.test(hay) && !/\bused\b/.test(hay)) {
    return "new";
  }
  if (/\b(pre[- ]owned|used|acceptable|very good|good condition|for parts)\b/.test(hay)) {
    return "used";
  }
  return "unknown";
}

function firstText(doc: DocumentLike, selectors: string[]): string | null {
  for (const sel of selectors) {
    const el = doc.querySelector(sel);
    if (!el) continue;
    const text = (el.textContent ?? el.getAttribute?.("content") ?? "").replace(/\s+/g, " ").trim();
    if (text) return text;
  }
  return null;
}

function cleanEbayTitle(raw: string): string {
  return raw
    .replace(/^Details about\s+/i, "")
    .replace(/\s*\|\s*eBay\s*$/i, "")
    .replace(/\s+/g, " ")
    .trim();
}

function cleanAmazonTitle(raw: string): string {
  return raw
    .replace(/^Amazon\.com\s*:\s*/i, "")
    .replace(/\s*:\s*Amazon\.com\s*$/i, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function parseProductPage(doc: DocumentLike, url: string): ParsedListing | null {
  const marketplace = detectMarketplace(url);
  if (marketplace === "unknown") return null;

  if (marketplace === "ebay") {
    const rawTitle =
      firstText(doc, [
        "h1.x-item-title__mainTitle span",
        "h1.x-item-title__mainTitle",
        '[data-testid="x-item-title"] h1',
        "#itemTitle",
      ]) ?? (doc.title ? cleanEbayTitle(doc.title) : "");

    const title = cleanEbayTitle(rawTitle);
    if (!title) return null;

    const rawPriceText = firstText(doc, [
      ".x-price-primary .ux-textspans",
      '[data-testid="x-price-primary"] .ux-textspans',
      ".x-bin-price__content .ux-textspans",
      "#prcIsum",
      '[itemprop="price"]',
    ]);

    const price = parseUsdPrice(rawPriceText);
    const shippingText = firstText(doc, [
      ".ux-labels-values--shipping .ux-labels-values__values-content .ux-textspans",
      ".ux-labels-values--shipping .ux-textspans--BOLD",
      "#fshippingCost",
    ]);
    const conditionText = firstText(doc, [
      ".x-item-condition-text .ux-textspans",
      '[data-testid="x-item-condition-text"] .ux-textspans',
      "#vi-itm-cond",
    ]);

    return {
      marketplace,
      url,
      itemId: extractItemId(url, marketplace),
      title,
      listedPriceUsd: price.amountUsd,
      shippingUsd: parseShippingUsd(shippingText),
      currency: price.currency,
      isUsd: price.isUsd,
      condition: normalizeCondition(conditionText, title),
      rawPriceText,
    };
  }

  // Amazon product page
  const rawTitle =
    firstText(doc, [
      "#productTitle",
      "h1#title span",
      "h1.product-title-word-break",
    ]) ?? (doc.title ? cleanAmazonTitle(doc.title) : "");

  const title = cleanAmazonTitle(rawTitle);
  if (!title) return null;

  const rawPriceText = firstText(doc, [
    "#corePriceDisplay_desktop_feature_div .priceToPay .a-offscreen",
    "#corePriceDisplay_desktop_feature_div .a-price:not(.a-text-price) .a-offscreen",
    "#corePrice_feature_div .a-price:not(.a-text-price) .a-offscreen",
    ".apexPriceToPay .a-offscreen",
    "#price_inside_buybox",
    "#priceblock_dealprice",
    "#priceblock_ourprice",
    "#tp_price_block_total_price_ww .a-offscreen",
  ]);

  const price = parseUsdPrice(rawPriceText);
  const shippingText = firstText(doc, [
    "#deliveryBlockMessage",
    "#mir-layout-DELIVERY_BLOCK",
  ]);
  const conditionText = firstText(doc, [
    "#renewedProgramDescriptionAtf",
    "#usedBuySection .a-color-base",
  ]);

  return {
    marketplace,
    url,
    itemId: extractItemId(url, marketplace),
    title,
    listedPriceUsd: price.amountUsd,
    shippingUsd: parseShippingUsd(shippingText),
    currency: price.currency,
    isUsd: price.isUsd,
    condition: normalizeCondition(conditionText, title),
    rawPriceText,
  };
}
