import type {
  EvaluationResult,
  ParsedListing,
  SearchIndexItem,
  SearchIndexPayload,
  TrapFlag,
} from "./types.js";

const BASE_URL = "https://bestpricechart.com";

const STOP_WORDS = new Set([
  "the",
  "and",
  "for",
  "with",
  "from",
  "new",
  "used",
  "open",
  "box",
  "sealed",
  "genuine",
  "original",
  "oem",
  "free",
  "shipping",
  "fast",
  "ship",
  "lot",
  "bundle",
  "set",
  "black",
  "white",
  "silver",
  "gray",
  "grey",
  "blue",
  "red",
  "green",
  "gold",
  "edition",
  "version",
  "series",
  "model",
  "only",
  "parts",
  "replacement",
  "tested",
  "working",
  "good",
  "great",
  "mint",
  "condition",
  "refurbished",
  "renewed",
  "unlocked",
  "authentic",
  "pack",
]);

const CAMERA_HINT =
  /\b(camera|dslr|mirrorless|sony\s*alpha|a7|a6\d{3}|nikon|canon\s*eos|fujifilm|x-t\d+|lumix|olympus|leica)\b/i;

interface TrapRule {
  category: TrapFlag["category"];
  severity: "high" | "medium";
  pattern: RegExp;
  message: string;
  skipIfReplacementPartMarket?: boolean;
  skipIfCameraBody?: boolean;
}

const TRAP_RULES: TrapRule[] = [
  {
    category: "empty_box",
    severity: "high",
    pattern:
      /\b(empty\s+box|box\s+only|original\s+box\s+only|retail\s+box\s+only|packaging\s+only|no\s+(?:phone|console|device|headset|watch|camera|unit|machine|tool)\s+included)\b/i,
    message: "Listing appears to sell an empty box or packaging without the main unit.",
  },
  {
    category: "for_parts",
    severity: "high",
    pattern:
      /\b(for\s+parts(?:\s+or\s+not\s+working)?|parts\s+only|not\s+working|broken\s+(?:screen|unit|for\s+parts)|non[- ]working|as[- ]is\s+(?:broken|untested|parts)|untested\s+(?:as[- ]is|for\s+parts)|dead\s+unit|no\s+power)\b/i,
    message: "Listing states broken, untested, or for-parts condition rather than a working main unit.",
  },
  {
    category: "battery_or_charger",
    severity: "high",
    pattern:
      /\b(battery\s+only|charger\s+only|power\s+(?:cord|cable|adapter|supply|brick)\s+only|charging\s+(?:dock|cable|cradle|base|station)\s+only|ac\s+adapter\s+for|replacement\s+(?:battery|charger|power\s+cord|adapter))\b/i,
    message: "Listing appears to be a battery, charger, or power adapter only.",
    skipIfReplacementPartMarket: true,
  },
  {
    category: "replacement_part",
    severity: "high",
    pattern:
      /\b(replacement\s+(?:filter|filters|pad|pads|brush|brushes|roller|blade|blades|hose|lid|nozzle|belt|cartridge|gasket|seal|impeller|motor|head|screen|glass|part|parts|kit|bowl|basket|cup|wand|tube|handle)|hepa\s+filter\s+(?:pack|for|replacement)|dust\s+bags?\s+(?:for|pack|replacement)|refill\s+pack\s+for|spare\s+parts?\s+for|repair\s+kit\s+for)\b/i,
    message: "Listing targets a replacement filter, consumable, or spare part instead of a complete unit.",
    skipIfReplacementPartMarket: true,
  },
  {
    category: "case_or_cover",
    severity: "high",
    pattern:
      /\b((?:carrying|protective|hard|travel|silicone|leather|clear)\s+case\s+for|case\s+only|cover\s+only|sleeve\s+only|bag\s+only|pouch\s+only|screen\s+protector\s+for|tempered\s+glass\s+for|wall\s+mount\s+for|mounting\s+bracket\s+for)\b/i,
    message: "Listing sells a case, cover, mount, or protector rather than the product itself.",
    skipIfReplacementPartMarket: true,
  },
  {
    category: "manual_or_accessory",
    severity: "high",
    pattern:
      /\b((?:user|owner'?s?|instruction|service)\s+manual\s+only|manual\s+only|remote\s+(?:control\s+)?only|controller\s+only|strap\s+only|stand\s+only|dock\s+only|lid\s+only|cable\s+only|cord\s+only|ear\s*(?:pads|tips|cushions)\s+(?:for|only)|shell\s+only|housing\s+only|frame\s+only|lens\s+cap\s+for)\b/i,
    message: "Listing appears to be a standalone accessory, manual, or shell.",
    skipIfReplacementPartMarket: true,
  },
  {
    category: "host_only",
    severity: "medium",
    pattern:
      /\b(console\s+only|headset\s+only|tool\s+only|bare\s+tool|body\s+only|no\s+(?:battery|charger|controller|controllers|cables|cords|accessories)|unit\s+only)\b/i,
    message: "Listing excludes standard bundle accessories (e.g., console-only or bare tool).",
    skipIfCameraBody: true,
  },
];

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function buildOffersUrl(slug: string | null): string {
  if (!slug) {
    return `${BASE_URL}/prices?utm_source=chrome_ext&utm_medium=extension`;
  }
  return `${BASE_URL}/prices/${encodeURIComponent(slug)}?utm_source=chrome_ext&utm_medium=extension`;
}

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter((t) => t.length >= 2);
}

export function detectTitleTrapFlags(
  title: string,
  options: { isReplacementPartMarket?: boolean } = {}
): TrapFlag[] {
  const clean = title.trim();
  const isCamera = CAMERA_HINT.test(clean);
  const flags: TrapFlag[] = [];

  for (const rule of TRAP_RULES) {
    if (rule.skipIfReplacementPartMarket && options.isReplacementPartMarket) continue;
    const match = clean.match(rule.pattern);
    if (!match) continue;
    if (rule.skipIfCameraBody && isCamera && /^body\s+only$/i.test(match[0])) continue;
    flags.push({
      category: rule.category,
      severity: rule.severity,
      matchedText: match[0],
      message: rule.message,
    });
  }

  return flags;
}

/**
 * Matches a noisy eBay/Amazon listing title against BestPriceChart's live search index.
 * Uses strict full-market-name token coverage so unrelated products never receive a false match.
 */
export function matchMarketForListingTitle(
  title: string,
  items: SearchIndexItem[]
): SearchIndexItem | null {
  const titleLower = title.toLowerCase();
  const titleTokens = tokenize(titleLower);
  if (titleTokens.length === 0) return null;
  const titleTokenSet = new Set(titleTokens);

  let best: { item: SearchIndexItem; score: number } | null = null;

  for (const item of items) {
    const nameLower = item.name.toLowerCase();
    const nameTokens = tokenize(nameLower);
    if (nameTokens.length === 0) continue;

    // Every non-stop token in the market name must appear in the listing title
    // (or all tokens if the market has <= 3 tokens) to prevent false matches like
    // matching "Apple Watch Band" to "Apple iPhone 12".
    const requiredTokens =
      nameTokens.length <= 3
        ? nameTokens
        : nameTokens.filter((t) => !STOP_WORDS.has(t));

    if (requiredTokens.length === 0) continue;

    let hitCount = 0;
    for (const token of requiredTokens) {
      if (titleTokenSet.has(token)) hitCount++;
    }

    const coverage = hitCount / requiredTokens.length;
    if (coverage < 1) {
      // Allow 1 missing token only for long 4+ token market names with >= 80% coverage
      if (!(requiredTokens.length >= 4 && coverage >= 0.8)) {
        continue;
      }
    }

    let score = coverage * 100;
    // Prefer exact phrase containment and more specific (longer) market names
    // e.g. "Apple iPhone 12 Pro" beats "Apple iPhone 12" when title says "iPhone 12 Pro"
    if (titleLower.includes(nameLower)) {
      score += 35;
    }
    score += Math.min(25, nameTokens.length * 6);
    if (item.sampleSufficient) score += 2;

    if (!best || score > best.score || (score === best.score && item.demandRank < best.item.demandRank)) {
      best = { item, score };
    }
  }

  return best && best.score >= 100 ? best.item : null;
}

export function evaluateListing(
  listing: ParsedListing,
  index: SearchIndexPayload,
  meta: { fromCache?: boolean } = {}
): EvaluationResult {
  const market = matchMarketForListingTitle(listing.title, index.items);
  const trapFlags = detectTitleTrapFlags(listing.title, {
    isReplacementPartMarket: market?.isReplacementPart ?? false,
  });

  const marketSummary = market
    ? {
        slug: market.slug,
        name: market.name,
        sectorName: market.sectorName,
        categoryName: market.categoryName,
        fairLow: market.fairLow,
        median: market.median,
        fairHigh: market.fairHigh,
        mainCount: market.mainCount,
        trapCount: market.trapCount,
        trapMinPrice: market.trapMinPrice,
        sampleSufficient: market.sampleSufficient,
        minSampleThreshold: market.minSampleThreshold,
      }
    : null;

  const offersUrl = buildOffersUrl(market?.slug ?? null);
  const baseFields = {
    listing,
    market: marketSummary,
    offersUrl,
    snapshotUpdatedAt: index.updatedAt,
    totalTrackedMarkets: index.total,
    fromCache: meta.fromCache,
  };

  const hasHighTrap = trapFlags.some((f) => f.severity === "high");

  if (!listing.isUsd && listing.currency !== "UNKNOWN") {
    return {
      ...baseFields,
      status: hasHighTrap ? "TRAP_WARNING" : "NON_USD_CURRENCY",
      headline: hasHighTrap ? "Accessory / Parts Trap Detected" : `Non-USD Listing (${listing.currency})`,
      summary: hasHighTrap
        ? trapFlags[0].message
        : `Listing price is in ${listing.currency}. BestPriceChart fair-price bands are verified USD benchmarks only.`,
      landedPriceUsd: null,
      deltaFromMedianUsd: null,
      deltaFromMedianPct: null,
      deltaFromBandUsd: null,
      deltaFromBandPct: null,
      trapFlags,
    };
  }

  const landedPriceUsd =
    listing.listedPriceUsd != null
      ? round2(listing.listedPriceUsd + Math.max(0, listing.shippingUsd))
      : null;

  if (!market) {
    if (hasHighTrap) {
      return {
        ...baseFields,
        status: "TRAP_WARNING",
        headline: "Accessory / Parts Trap Detected",
        summary: `${trapFlags[0].message} (No matching BestPriceChart price band for this exact item.)`,
        landedPriceUsd,
        deltaFromMedianUsd: null,
        deltaFromMedianPct: null,
        deltaFromBandUsd: null,
        deltaFromBandPct: null,
        trapFlags,
      };
    }
    return {
      ...baseFields,
      status: "NO_MATCH",
      headline: "Not in Verified Price Index",
      summary: `No matching market found across ${index.total} tracked BestPriceChart products. Price bands are never fabricated.`,
      landedPriceUsd,
      deltaFromMedianUsd: null,
      deltaFromMedianPct: null,
      deltaFromBandUsd: null,
      deltaFromBandPct: null,
      trapFlags,
    };
  }

  const hasFairBand =
    market.sampleSufficient &&
    market.fairLow != null &&
    market.median != null &&
    market.fairHigh != null;

  if (!hasFairBand) {
    return {
      ...baseFields,
      status: hasHighTrap ? "TRAP_WARNING" : "INSUFFICIENT_SAMPLE",
      headline: hasHighTrap ? "Accessory / Parts Trap Detected" : "Fair Band Withheld",
      summary: hasHighTrap
        ? `${trapFlags[0].message} (${market.name} currently has only ${market.mainCount}/${market.minSampleThreshold} complete-unit samples.)`
        : `${market.name} has only ${market.mainCount} complete main-unit listings (minimum ${market.minSampleThreshold} required before publishing a fair band).`,
      landedPriceUsd,
      deltaFromMedianUsd: null,
      deltaFromMedianPct: null,
      deltaFromBandUsd: null,
      deltaFromBandPct: null,
      trapFlags,
    };
  }

  const fairLow = market.fairLow!;
  const median = market.median!;
  const fairHigh = market.fairHigh!;

  if (landedPriceUsd == null) {
    return {
      ...baseFields,
      status: hasHighTrap ? "TRAP_WARNING" : "NO_PRICE",
      headline: hasHighTrap ? "Accessory / Parts Trap Detected" : `Fair Band: $${Math.round(fairLow)}–$${Math.round(fairHigh)}`,
      summary: hasHighTrap
        ? trapFlags[0].message
        : `Could not read a USD asking price on this page. Verified ${market.name} fair band is $${fairLow}–$${fairHigh} (median $${median}).`,
      landedPriceUsd: null,
      deltaFromMedianUsd: null,
      deltaFromMedianPct: null,
      deltaFromBandUsd: null,
      deltaFromBandPct: null,
      trapFlags,
    };
  }

  const deltaFromMedianUsd = round2(landedPriceUsd - median);
  const deltaFromMedianPct = round2(((landedPriceUsd - median) / median) * 100);
  const deltaFromBandUsd =
    landedPriceUsd < fairLow
      ? round2(landedPriceUsd - fairLow)
      : landedPriceUsd > fairHigh
        ? round2(landedPriceUsd - fairHigh)
        : 0;
  const deltaFromBandPct =
    landedPriceUsd < fairLow
      ? round2(((landedPriceUsd - fairLow) / fairLow) * 100)
      : landedPriceUsd > fairHigh
        ? round2(((landedPriceUsd - fairHigh) / fairHigh) * 100)
        : 0;

  const suspiciousLow =
    (market.trapMinPrice != null &&
      market.trapMinPrice > 0 &&
      landedPriceUsd <= market.trapMinPrice * 1.15 &&
      landedPriceUsd < fairLow) ||
    landedPriceUsd < fairLow * 0.38;

  const allTrapFlags = [...trapFlags];
  if (suspiciousLow) {
    allTrapFlags.push({
      category: "price_floor",
      severity: "high",
      matchedText: `$${landedPriceUsd.toFixed(2)}`,
      message: `Asking price ($${landedPriceUsd.toFixed(2)}) sits far below the $${fairLow}–$${fairHigh} complete-unit fair band; inspect closely for parts-only or accessory traps.`,
    });
  }

  if (hasHighTrap || suspiciousLow) {
    return {
      ...baseFields,
      status: "TRAP_WARNING",
      headline: hasHighTrap ? "Accessory / Parts Trap" : "Suspiciously Low — Check Unit",
      summary: allTrapFlags[0].message,
      landedPriceUsd,
      deltaFromMedianUsd,
      deltaFromMedianPct,
      deltaFromBandUsd,
      deltaFromBandPct,
      trapFlags: allTrapFlags,
    };
  }

  if (landedPriceUsd < fairLow) {
    return {
      ...baseFields,
      status: "BELOW_BAND",
      headline: `Below Band (-$${Math.abs(deltaFromBandUsd).toFixed(0)})`,
      summary: `$${landedPriceUsd.toFixed(2)} is ${Math.abs(deltaFromBandPct).toFixed(1)}% below the $${fairLow}–$${fairHigh} fair band floor for ${market.name}.${
        allTrapFlags.length > 0 ? " Verify bundle completeness." : ""
      }`,
      landedPriceUsd,
      deltaFromMedianUsd,
      deltaFromMedianPct,
      deltaFromBandUsd,
      deltaFromBandPct,
      trapFlags: allTrapFlags,
    };
  }

  if (landedPriceUsd <= fairHigh) {
    return {
      ...baseFields,
      status: "FAIR",
      headline: "Fair Market Price",
      summary: `$${landedPriceUsd.toFixed(2)} sits inside the $${fairLow}–$${fairHigh} fair price band (median $${median}) for ${market.name}.`,
      landedPriceUsd,
      deltaFromMedianUsd,
      deltaFromMedianPct,
      deltaFromBandUsd: 0,
      deltaFromBandPct: 0,
      trapFlags: allTrapFlags,
    };
  }

  return {
    ...baseFields,
    status: "OVERPRICED",
    headline: `Overpriced (+$${deltaFromBandUsd.toFixed(0)})`,
    summary: `$${landedPriceUsd.toFixed(2)} is ${deltaFromBandPct.toFixed(1)}% above the $${fairHigh} fair-band ceiling (median $${median}) for ${market.name}.`,
    landedPriceUsd,
    deltaFromMedianUsd,
    deltaFromMedianPct,
    deltaFromBandUsd,
    deltaFromBandPct,
    trapFlags: allTrapFlags,
  };
}
