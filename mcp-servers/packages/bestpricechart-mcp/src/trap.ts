import type { SearchIndexItem } from "./client.js";

export type DealCondition = "new" | "open-box" | "refurbished" | "used";

export type TrapCategory =
  | "empty_box"
  | "for_parts"
  | "battery_or_charger"
  | "replacement_part"
  | "case_or_cover"
  | "manual_or_accessory"
  | "host_only";

export interface TrapSignal {
  category: TrapCategory;
  severity: "high" | "medium";
  matchedText: string;
  explanation: string;
}

export interface TitleTrapAnalysis {
  isTrapLikely: boolean;
  severity: "none" | "medium" | "high";
  signals: TrapSignal[];
}

interface TrapRule {
  category: TrapCategory;
  severity: "high" | "medium";
  pattern: RegExp;
  explanation: string;
  skipIfReplacementPartMarket?: boolean;
  skipIfCameraBody?: boolean;
}

const CAMERA_HINT = /\b(camera|dslr|mirrorless|sony\s*alpha|a7|a6\d{3}|nikon|canon\s*eos|fujifilm|x-t\d+|lumix|olympus|leica)\b/i;

const TRAP_RULES: TrapRule[] = [
  {
    category: "empty_box",
    severity: "high",
    pattern:
      /\b(empty\s+box|box\s+only|original\s+box\s+only|retail\s+box\s+only|packaging\s+only|no\s+(?:phone|console|device|headset|watch|camera|unit|machine|tool)\s+included)\b/i,
    explanation: "Listing appears to sell empty packaging or box without the main product.",
  },
  {
    category: "for_parts",
    severity: "high",
    pattern:
      /\b(for\s+parts(?:\s+or\s+not\s+working)?|parts\s+only|not\s+working|broken\s+(?:screen|unit|for\s+parts)|non[- ]working|as[- ]is\s+(?:broken|untested|parts)|untested\s+(?:as[- ]is|for\s+parts)|dead\s+unit|no\s+power|read\s+description\s*[-–—:]?\s*broken)\b/i,
    explanation: "Listing indicates a broken, untested, or parts-only unit rather than a working main unit.",
  },
  {
    category: "battery_or_charger",
    severity: "high",
    pattern:
      /\b(battery\s+only|charger\s+only|power\s+(?:cord|cable|adapter|supply|brick)\s+only|charging\s+(?:dock|cable|cradle|base|station)\s+only|ac\s+adapter\s+for|replacement\s+(?:battery|charger|power\s+cord|adapter))\b/i,
    explanation: "Listing sells only a battery, charger, or power cable instead of the main device.",
    skipIfReplacementPartMarket: true,
  },
  {
    category: "replacement_part",
    severity: "high",
    pattern:
      /\b(replacement\s+(?:filter|filters|pad|pads|brush|brushes|roller|blade|blades|hose|lid|nozzle|belt|cartridge|gasket|seal|impeller|motor|head|screen|glass|part|parts|kit|bowl|basket|bucket|cup|wand|tube|handle)|hepa\s+filter\s+(?:pack|for|replacement)|dust\s+bags?\s+(?:for|pack|replacement)|refill\s+pack\s+for|spare\s+parts?\s+for|repair\s+kit\s+for|filter\s+(?:pack|cartridge)\s+for)\b/i,
    explanation: "Listing targets a consumable, filter, or replacement part rather than a complete main unit.",
    skipIfReplacementPartMarket: true,
  },
  {
    category: "case_or_cover",
    severity: "high",
    pattern:
      /\b((?:carrying|protective|hard|travel|silicone|leather|clear)\s+case\s+for|case\s+only|cover\s+only|sleeve\s+only|bag\s+only|pouch\s+only|screen\s+protector\s+for|tempered\s+glass\s+for|wall\s+mount\s+for|mounting\s+bracket\s+for|skin\s+decal\s+for)\b/i,
    explanation: "Listing sells a case, cover, mount, or protector rather than the product itself.",
    skipIfReplacementPartMarket: true,
  },
  {
    category: "manual_or_accessory",
    severity: "high",
    pattern:
      /\b((?:user|owner'?s?|instruction|service)\s+manual\s+only|manual\s+only|remote\s+(?:control\s+)?only|controller\s+only|strap\s+only|band\s+only|stand\s+only|dock\s+only|lid\s+only|cable\s+only|cord\s+only|ear\s*(?:pads|tips|cushions)\s+(?:for|only)|shell\s+only|housing\s+only|frame\s+only|lens\s+cap\s+for|replacement\s+remote\s+for)\b/i,
    explanation: "Listing appears to be a standalone accessory, manual, or partial shell rather than the full product.",
    skipIfReplacementPartMarket: true,
  },
  {
    category: "host_only",
    severity: "medium",
    pattern:
      /\b(console\s+only|headset\s+only|tool\s+only|bare\s+tool|body\s+only|no\s+(?:battery|charger|controller|controllers|cables|cords|accessories)|unit\s+only)\b/i,
    explanation:
      "Listing excludes standard bundle components (e.g., bare tool, console-only, or no battery/controller); compare carefully against complete-unit prices.",
    skipIfCameraBody: true,
  },
];

export function analyzeListingTitleTrap(
  title: string,
  options: { isReplacementPartMarket?: boolean } = {}
): TitleTrapAnalysis {
  const cleanTitle = title.trim();
  const isCamera = CAMERA_HINT.test(cleanTitle);
  const signals: TrapSignal[] = [];

  for (const rule of TRAP_RULES) {
    if (rule.skipIfReplacementPartMarket && options.isReplacementPartMarket) {
      continue;
    }
    const match = cleanTitle.match(rule.pattern);
    if (!match) continue;
    if (rule.skipIfCameraBody && isCamera && /^body\s+only$/i.test(match[0])) {
      continue;
    }
    signals.push({
      category: rule.category,
      severity: rule.severity,
      matchedText: match[0],
      explanation: rule.explanation,
    });
  }

  const hasHigh = signals.some((s) => s.severity === "high");
  const hasMedium = signals.some((s) => s.severity === "medium");

  return {
    isTrapLikely: hasHigh || hasMedium,
    severity: hasHigh ? "high" : hasMedium ? "medium" : "none",
    signals,
  };
}

export type PriceVerdict =
  | "TRAP_WARNING"
  | "SUSPICIOUS_LOW"
  | "STRONG_BUY"
  | "BELOW_BAND"
  | "FAIR_VALUE"
  | "OVERPRICED"
  | "INSUFFICIENT_SAMPLE"
  | "NO_PRICE_PROVIDED"
  | "NO_MARKET_MATCH";

const CONDITION_TARGET_DISCOUNT: Record<DealCondition, number> = {
  new: 0.08,
  "open-box": 0.16,
  refurbished: 0.22,
  used: 0.3,
};

export interface ListingEvaluation {
  priceVerdict: PriceVerdict;
  verdictLabel: string;
  verdictReason: string;
  landedPriceUsd: number | null;
  deltaFromMedianUsd: number | null;
  deltaFromMedianPct: number | null;
  deltaFromBandUsd: number | null;
  priceTriggeredSuspiciousLow: boolean;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function evaluateListingPrice(params: {
  market: SearchIndexItem | null;
  titleTrap: TitleTrapAnalysis;
  listedPriceUsd?: number;
  shippingUsd?: number;
  condition?: DealCondition;
}): ListingEvaluation {
  const { market, titleTrap, listedPriceUsd, shippingUsd = 0, condition = "used" } = params;
  const landed =
    typeof listedPriceUsd === "number" && Number.isFinite(listedPriceUsd) && listedPriceUsd > 0
      ? round2(listedPriceUsd + Math.max(0, Number.isFinite(shippingUsd) ? shippingUsd : 0))
      : null;

  if (!market) {
    if (titleTrap.severity === "high") {
      return {
        priceVerdict: "TRAP_WARNING",
        verdictLabel: "Likely Accessory / Parts / Box-Only Trap",
        verdictReason:
          "Title matches high-confidence accessory, replacement-part, or box-only trap patterns. No matching BestPriceChart market benchmark was found for price comparison.",
        landedPriceUsd: landed,
        deltaFromMedianUsd: null,
        deltaFromMedianPct: null,
        deltaFromBandUsd: null,
        priceTriggeredSuspiciousLow: false,
      };
    }
    return {
      priceVerdict: "NO_MARKET_MATCH",
      verdictLabel: "No Verified Market Match",
      verdictReason:
        "No matching BestPriceChart product market met the confidence threshold. Fair price band is not fabricated.",
      landedPriceUsd: landed,
      deltaFromMedianUsd: null,
      deltaFromMedianPct: null,
      deltaFromBandUsd: null,
      priceTriggeredSuspiciousLow: false,
    };
  }

  const hasBand =
    market.sampleSufficient &&
    market.fairLow != null &&
    market.median != null &&
    market.fairHigh != null;

  if (!hasBand) {
    return {
      priceVerdict: titleTrap.severity === "high" ? "TRAP_WARNING" : "INSUFFICIENT_SAMPLE",
      verdictLabel:
        titleTrap.severity === "high"
          ? "Likely Accessory / Parts Trap (Market Fair Band Withheld)"
          : "Fair Price Band Withheld (Insufficient Sample)",
      verdictReason: `BestPriceChart currently has only ${market.mainCount} complete main-unit listings for ${market.name} (minimum ${market.minSampleThreshold} required before publishing a fair band).`,
      landedPriceUsd: landed,
      deltaFromMedianUsd: null,
      deltaFromMedianPct: null,
      deltaFromBandUsd: null,
      priceTriggeredSuspiciousLow: false,
    };
  }

  const fairLow = market.fairLow!;
  const median = market.median!;
  const fairHigh = market.fairHigh!;

  if (landed === null) {
    return {
      priceVerdict: titleTrap.severity === "high" ? "TRAP_WARNING" : "NO_PRICE_PROVIDED",
      verdictLabel:
        titleTrap.severity === "high"
          ? "Likely Accessory / Parts Trap"
          : "Title Checked (Provide Price for Band Delta)",
      verdictReason:
        titleTrap.severity === "high"
          ? `Title triggered accessory/parts trap signals against ${market.name} (fair band $${fairLow}–$${fairHigh}, median $${median}).`
          : `Matched ${market.name} (fair band $${fairLow}–$${fairHigh}, median $${median}). Provide listed_price_usd to evaluate price delta.`,
      landedPriceUsd: null,
      deltaFromMedianUsd: null,
      deltaFromMedianPct: null,
      deltaFromBandUsd: null,
      priceTriggeredSuspiciousLow: false,
    };
  }

  const deltaFromMedianUsd = round2(landed - median);
  const deltaFromMedianPct = round2(((landed - median) / median) * 100);
  const deltaFromBandUsd =
    landed < fairLow ? round2(landed - fairLow) : landed > fairHigh ? round2(landed - fairHigh) : 0;

  const trapFloor = market.trapMinPrice;
  const priceTriggeredSuspiciousLow =
    (typeof trapFloor === "number" && trapFloor > 0 && landed <= trapFloor * 1.15 && landed < fairLow) ||
    landed < fairLow * 0.38;

  if (titleTrap.severity === "high") {
    return {
      priceVerdict: "TRAP_WARNING",
      verdictLabel: "Likely Accessory / Parts / Box-Only Trap",
      verdictReason: `Listing title contains accessory/parts trap wording (${titleTrap.signals
        .map((s) => `"${s.matchedText}"`)
        .join(", ")}). Complete ${market.name} main units trade at $${fairLow}–$${fairHigh} (median $${median}).`,
      landedPriceUsd: landed,
      deltaFromMedianUsd,
      deltaFromMedianPct,
      deltaFromBandUsd,
      priceTriggeredSuspiciousLow,
    };
  }

  if (priceTriggeredSuspiciousLow) {
    return {
      priceVerdict: "SUSPICIOUS_LOW",
      verdictLabel: "Suspiciously Low — Verify Complete Main Unit",
      verdictReason: `Landed price ($${landed.toFixed(2)}) sits far below the ${market.name} complete-unit fair band ($${fairLow}–$${fairHigh})${
        trapFloor ? ` and near observed accessory/trap prices ($${trapFloor})` : ""
      }. Verify this is not parts-only, an empty box, or a single accessory.`,
      landedPriceUsd: landed,
      deltaFromMedianUsd,
      deltaFromMedianPct,
      deltaFromBandUsd,
      priceTriggeredSuspiciousLow: true,
    };
  }

  const targetCeiling = round2(median * (1 - CONDITION_TARGET_DISCOUNT[condition]));

  if (landed < fairLow) {
    return {
      priceVerdict: "BELOW_BAND",
      verdictLabel: "Below Fair Band Floor",
      verdictReason: `Landed price ($${landed.toFixed(2)}) is $${Math.abs(deltaFromBandUsd).toFixed(2)} below the ${market.name} fair band floor ($${fairLow}–$${fairHigh}, median $${median}).${
        titleTrap.severity === "medium"
          ? " Note: title mentions host/console/tool-only wording — verify included accessories."
          : ""
      }`,
      landedPriceUsd: landed,
      deltaFromMedianUsd,
      deltaFromMedianPct,
      deltaFromBandUsd,
      priceTriggeredSuspiciousLow: false,
    };
  }

  if (landed <= targetCeiling) {
    return {
      priceVerdict: "STRONG_BUY",
      verdictLabel: "Strong Value Inside Fair Band",
      verdictReason: `Landed price ($${landed.toFixed(2)}) beats the $${targetCeiling.toFixed(2)} target buy ceiling for ${condition} condition against the ${market.name} median ($${median}).`,
      landedPriceUsd: landed,
      deltaFromMedianUsd,
      deltaFromMedianPct,
      deltaFromBandUsd,
      priceTriggeredSuspiciousLow: false,
    };
  }

  if (landed <= fairHigh) {
    return {
      priceVerdict: "FAIR_VALUE",
      verdictLabel: "Inside Fair Market Band",
      verdictReason: `Landed price ($${landed.toFixed(2)}) sits within the ${market.name} interquartile fair band ($${fairLow}–$${fairHigh}, median $${median}).`,
      landedPriceUsd: landed,
      deltaFromMedianUsd,
      deltaFromMedianPct,
      deltaFromBandUsd,
      priceTriggeredSuspiciousLow: false,
    };
  }

  return {
    priceVerdict: "OVERPRICED",
    verdictLabel: "Above Fair Market Band",
    verdictReason: `Landed price ($${landed.toFixed(2)}) is $${deltaFromBandUsd.toFixed(2)} above the ${market.name} fair band ceiling ($${fairHigh}, median $${median}).`,
    landedPriceUsd: landed,
    deltaFromMedianUsd,
    deltaFromMedianPct,
    deltaFromBandUsd,
    priceTriggeredSuspiciousLow: false,
  };
}
