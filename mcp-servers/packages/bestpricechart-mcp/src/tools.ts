import { BestPriceChartClient, type SearchIndexItem, type MarketOffer } from "./client.js";
import {
  analyzeListingTitleTrap,
  evaluateListingPrice,
  type DealCondition,
  type ListingEvaluation,
  type TitleTrapAnalysis,
} from "./trap.js";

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
  "pro",
  "max",
  "plus",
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
  "unlocked",
  "authentic",
]);

export function tokenize(input: string): string[] {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter((t) => t.length >= 2);
}

export function significantTokens(input: string): string[] {
  return tokenize(input).filter((t) => !STOP_WORDS.has(t));
}

export interface MarketMatch {
  item: SearchIndexItem;
  score: number;
}

export function rankMarketsForQuery(
  items: SearchIndexItem[],
  query: string,
  options: { sector?: string; limit?: number; minScore?: number } = {}
): MarketMatch[] {
  const qNorm = query.trim().toLowerCase();
  if (!qNorm) return [];
  const qSlug = qNorm.replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const qTokens = tokenize(qNorm);
  const qSig = significantTokens(qNorm);
  const sectorFilter = options.sector?.trim().toLowerCase();

  const matches: MarketMatch[] = [];

  for (const item of items) {
    if (sectorFilter) {
      const sKey = item.sectorKey.toLowerCase();
      const sName = item.sectorName.toLowerCase();
      if (sKey !== sectorFilter && !sName.includes(sectorFilter)) {
        continue;
      }
    }

    const nameLower = item.name.toLowerCase();
    const slugLower = item.slug.toLowerCase();
    const catLower = item.categoryName.toLowerCase();
    const itemTokens = tokenize(`${item.name} ${item.slug.replace(/-/g, " ")}`);
    const itemTokenSet = new Set(itemTokens);
    const nameTokens = tokenize(item.name);
    const nameSig = significantTokens(item.name);

    let score = 0;

    if (slugLower === qSlug || nameLower === qNorm) {
      score += 120;
    } else if (nameLower.includes(qNorm) || slugLower.includes(qSlug)) {
      score += 80;
    } else if (qNorm.includes(nameLower) && nameLower.length >= 4) {
      score += 75;
    }

    // Coverage of market name tokens inside query (great for long listing titles)
    if (nameTokens.length > 0) {
      const qSet = new Set(qTokens);
      let nameHits = 0;
      for (const nt of nameTokens) {
        if (qSet.has(nt)) nameHits++;
      }
      const marketCoverage = nameHits / nameTokens.length;
      if (marketCoverage === 1) {
        score += 65;
      } else if (marketCoverage >= 0.75) {
        score += 42 * marketCoverage;
      } else if (marketCoverage >= 0.5) {
        score += 22 * marketCoverage;
      }
    }

    // Coverage of query tokens inside market name/category
    const targetTokens = qSig.length > 0 ? qSig : qTokens;
    if (targetTokens.length > 0) {
      let queryHits = 0;
      let prefixHits = 0;
      for (const qt of targetTokens) {
        if (itemTokenSet.has(qt)) {
          queryHits++;
        } else if (itemTokens.some((it) => it.startsWith(qt) || (qt.length >= 4 && it.includes(qt)))) {
          prefixHits++;
        }
      }
      const queryCoverage = (queryHits + prefixHits * 0.5) / targetTokens.length;
      score += queryCoverage * 45;

      // Require at least one significant market token hit when matching from noisy titles
      if (nameSig.length > 0) {
        const qSigSet = new Set(qSig);
        const sigHits = nameSig.filter((t) => qSigSet.has(t)).length;
        if (sigHits === 0 && score < 80) {
          score *= 0.25;
        }
      }
    }

    // Small category tie-breaker
    if (catLower.includes(qNorm)) {
      score += 15;
    }

    // Slight boost for markets with published fair bands and higher demand
    if (score > 0 && item.sampleSufficient) {
      score += 3;
    }

    const minScore = options.minScore ?? 20;
    if (score >= minScore) {
      matches.push({ item, score: Math.round(score * 100) / 100 });
    }
  }

  matches.sort((a, b) => {
    if (Math.abs(b.score - a.score) > 0.5) return b.score - a.score;
    return a.item.demandRank - b.item.demandRank;
  });

  return matches.slice(0, options.limit ?? 5);
}

export interface SearchFairPriceResult {
  query: string;
  updatedAt: string;
  totalCatalogMarkets: number;
  matches: Array<{
    slug: string;
    name: string;
    sectorKey: string;
    sectorName: string;
    categoryName: string;
    sampleSufficient: boolean;
    minSampleThreshold: number;
    mainUnitCount: number;
    trapListingCount: number;
    fairBandUsd: { low: number; median: number; high: number } | null;
    observedMainRangeUsd: { min: number | null; max: number | null };
    trapMinPriceUsd: number | null;
    usedMarket: {
      available: boolean;
      offerCount: number;
      medianUsd: number | null;
    };
    peakDemandMonths: string[];
    isReplacementPart: boolean;
    citationUrl: string;
    topVerifiedOffers?: Array<{
      title: string;
      priceUsd: number;
      condition: string;
      sourceName: string;
      belowBandPct: number | null;
    }>;
  }>;
  note?: string;
}

export async function handleSearchFairPrice(
  client: BestPriceChartClient,
  args: {
    query: string;
    sector?: string;
    limit?: number;
    include_offers?: boolean;
  }
): Promise<SearchFairPriceResult> {
  const index = await client.getSearchIndex();
  const limit = Math.max(1, Math.min(20, Math.round(args.limit ?? 5)));
  const ranked = rankMarketsForQuery(index.items, args.query, {
    sector: args.sector,
    limit,
    minScore: 18,
  });

  const matches: SearchFairPriceResult["matches"] = [];

  for (const { item } of ranked) {
    let offers: MarketOffer[] | undefined;
    if (args.include_offers && matches.length < 3) {
      const resp = await client.getMarketOffers(item.slug);
      offers = resp?.offers.slice(0, 5);
    }

    matches.push({
      slug: item.slug,
      name: item.name,
      sectorKey: item.sectorKey,
      sectorName: item.sectorName,
      categoryName: item.categoryName,
      sampleSufficient: item.sampleSufficient,
      minSampleThreshold: item.minSampleThreshold,
      mainUnitCount: item.mainCount,
      trapListingCount: item.trapCount,
      fairBandUsd:
        item.sampleSufficient && item.fairLow != null && item.median != null && item.fairHigh != null
          ? { low: item.fairLow, median: item.median, high: item.fairHigh }
          : null,
      observedMainRangeUsd: { min: item.minMain, max: item.maxMain },
      trapMinPriceUsd: item.trapMinPrice,
      usedMarket: {
        available: item.hasPreOwnedMarket,
        offerCount: item.usedOfferCount,
        medianUsd: item.usedMedianPrice,
      },
      peakDemandMonths: item.peakMonths,
      isReplacementPart: item.isReplacementPart,
      citationUrl: client.priceUrl(item.slug),
      ...(offers
        ? {
            topVerifiedOffers: offers.map((o) => ({
              title: o.title,
              priceUsd: o.price,
              condition: o.condition,
              sourceName: o.sourceName,
              belowBandPct: o.belowBandPct,
            })),
          }
        : {}),
    });
  }

  return {
    query: args.query,
    updatedAt: index.updatedAt,
    totalCatalogMarkets: index.total,
    matches,
    ...(matches.length === 0
      ? {
          note: `No live BestPriceChart market matched "${args.query}". Fair price data is never fabricated; browse all tracked markets at ${client.baseUrl}/prices.`,
        }
      : {}),
  };
}

export interface CheckListingTrapResult {
  listingTitle: string;
  updatedAt: string;
  matchedMarket: {
    slug: string;
    name: string;
    sectorName: string;
    categoryName: string;
    sampleSufficient: boolean;
    mainUnitCount: number;
    fairBandUsd: { low: number; median: number; high: number } | null;
    trapMinPriceUsd: number | null;
    trapListingCount: number;
    citationUrl: string;
  } | null;
  titleTrapAnalysis: TitleTrapAnalysis;
  evaluation: ListingEvaluation;
  citationUrl: string;
}

export async function handleCheckListingTrap(
  client: BestPriceChartClient,
  args: {
    title: string;
    listed_price_usd?: number;
    shipping_usd?: number;
    product_query?: string;
    market_slug?: string;
    condition?: DealCondition;
  }
): Promise<CheckListingTrapResult> {
  const index = await client.getSearchIndex();
  let matchedItem: SearchIndexItem | null = null;

  if (args.market_slug) {
    const slugLower = args.market_slug.trim().toLowerCase();
    matchedItem = index.items.find((i) => i.slug.toLowerCase() === slugLower) ?? null;
  }

  if (!matchedItem && args.product_query) {
    const ranked = rankMarketsForQuery(index.items, args.product_query, {
      limit: 1,
      minScore: 30,
    });
    matchedItem = ranked[0]?.item ?? null;
  }

  if (!matchedItem) {
    const ranked = rankMarketsForQuery(index.items, args.title, {
      limit: 1,
      minScore: 55,
    });
    matchedItem = ranked[0]?.item ?? null;
  }

  const titleTrap = analyzeListingTitleTrap(args.title, {
    isReplacementPartMarket: matchedItem?.isReplacementPart ?? false,
  });

  const evaluation = evaluateListingPrice({
    market: matchedItem,
    titleTrap,
    listedPriceUsd: args.listed_price_usd,
    shippingUsd: args.shipping_usd ?? 0,
    condition: args.condition ?? "used",
  });

  const citationUrl = matchedItem ? client.priceUrl(matchedItem.slug) : client.dealCheckerUrl();

  return {
    listingTitle: args.title,
    updatedAt: index.updatedAt,
    matchedMarket: matchedItem
      ? {
          slug: matchedItem.slug,
          name: matchedItem.name,
          sectorName: matchedItem.sectorName,
          categoryName: matchedItem.categoryName,
          sampleSufficient: matchedItem.sampleSufficient,
          mainUnitCount: matchedItem.mainCount,
          fairBandUsd:
            matchedItem.sampleSufficient &&
            matchedItem.fairLow != null &&
            matchedItem.median != null &&
            matchedItem.fairHigh != null
              ? {
                  low: matchedItem.fairLow,
                  median: matchedItem.median,
                  high: matchedItem.fairHigh,
                }
              : null,
          trapMinPriceUsd: matchedItem.trapMinPrice,
          trapListingCount: matchedItem.trapCount,
          citationUrl: client.priceUrl(matchedItem.slug),
        }
      : null,
    titleTrapAnalysis: titleTrap,
    evaluation,
    citationUrl,
  };
}

function quantile(sorted: number[], p: number): number | null {
  if (sorted.length === 0) return null;
  if (sorted.length === 1) return Math.round(sorted[0] * 100) / 100;
  const idx = (sorted.length - 1) * p;
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  const frac = idx - lo;
  return Math.round((sorted[lo] * (1 - frac) + sorted[hi] * frac) * 100) / 100;
}

export interface CategoryPriceBandResult {
  query: string;
  updatedAt: string;
  matchedBy: "sector" | "category" | "none";
  sectorKey: string | null;
  sectorName: string | null;
  categoryLabel: string | null;
  totalMarkets: number;
  sufficientMarkets: number;
  totalCompleteListings: number;
  totalTrapsFiltered: number;
  categoryBandUsd: {
    q1MarketMedian: number;
    medianOfMedians: number;
    q3MarketMedian: number;
    lowestMarketMedian: number;
    highestMarketMedian: number;
  } | null;
  topMarkets: Array<{
    slug: string;
    name: string;
    categoryName: string;
    fairBandUsd: { low: number; median: number; high: number } | null;
    mainUnitCount: number;
    trapListingCount: number;
    citationUrl: string;
  }>;
  citationUrl: string;
  availableSectors?: Array<{ sectorKey: string; sectorName: string; marketCount: number }>;
}

export async function handleGetCategoryPriceBand(
  client: BestPriceChartClient,
  args: {
    category: string;
    sort_by?: "demand" | "median_asc" | "median_desc";
    limit?: number;
  }
): Promise<CategoryPriceBandResult> {
  const index = await client.getSearchIndex();
  const q = args.category.trim().toLowerCase();
  const limit = Math.max(1, Math.min(25, Math.round(args.limit ?? 10)));

  // 1. Exact or partial match on sectorKey / sectorName
  let matched = index.items.filter(
    (i) => i.sectorKey.toLowerCase() === q || i.sectorName.toLowerCase() === q
  );
  let matchedBy: "sector" | "category" | "none" = matched.length > 0 ? "sector" : "none";

  if (matched.length === 0) {
    const sectorPartial = index.items.filter(
      (i) => i.sectorKey.toLowerCase().includes(q) || i.sectorName.toLowerCase().includes(q)
    );
    if (sectorPartial.length > 0) {
      // Pick the most frequent matching sectorKey so mixed substring matches stay coherent
      const counts = new Map<string, number>();
      for (const item of sectorPartial) {
        counts.set(item.sectorKey, (counts.get(item.sectorKey) ?? 0) + 1);
      }
      const bestSector = [...counts.entries()].sort((a, b) => b[1] - a[1])[0][0];
      matched = sectorPartial.filter((i) => i.sectorKey === bestSector);
      matchedBy = "sector";
    }
  }

  // 2. Match on categoryName
  if (matched.length === 0) {
    matched = index.items.filter((i) => i.categoryName.toLowerCase().includes(q));
    if (matched.length > 0) {
      matchedBy = "category";
    }
  }

  if (matched.length === 0) {
    const sectorMap = new Map<string, { sectorKey: string; sectorName: string; marketCount: number }>();
    for (const item of index.items) {
      const existing = sectorMap.get(item.sectorKey);
      if (existing) {
        existing.marketCount++;
      } else {
        sectorMap.set(item.sectorKey, {
          sectorKey: item.sectorKey,
          sectorName: item.sectorName,
          marketCount: 1,
        });
      }
    }
    return {
      query: args.category,
      updatedAt: index.updatedAt,
      matchedBy: "none",
      sectorKey: null,
      sectorName: null,
      categoryLabel: null,
      totalMarkets: 0,
      sufficientMarkets: 0,
      totalCompleteListings: 0,
      totalTrapsFiltered: 0,
      categoryBandUsd: null,
      topMarkets: [],
      citationUrl: `${client.baseUrl}/categories`,
      availableSectors: [...sectorMap.values()].sort((a, b) => b.marketCount - a.marketCount),
    };
  }

  const sufficient = matched.filter(
    (i) => i.sampleSufficient && i.median != null && i.fairLow != null && i.fairHigh != null
  );
  const sortedMedians = sufficient.map((i) => i.median!).sort((a, b) => a - b);

  const sortBy = args.sort_by ?? "demand";
  const ordered = [...matched].sort((a, b) => {
    if (sortBy === "median_asc") {
      return (a.median ?? Number.POSITIVE_INFINITY) - (b.median ?? Number.POSITIVE_INFINITY);
    }
    if (sortBy === "median_desc") {
      return (b.median ?? -1) - (a.median ?? -1);
    }
    return a.demandRank - b.demandRank;
  });

  const primary = matched[0];
  const citationUrl =
    matchedBy === "sector" ? client.categoryUrl(primary.sectorKey) : client.categoryUrl(primary.sectorKey);

  return {
    query: args.category,
    updatedAt: index.updatedAt,
    matchedBy,
    sectorKey: primary.sectorKey,
    sectorName: primary.sectorName,
    categoryLabel: matchedBy === "sector" ? primary.sectorName : primary.categoryName,
    totalMarkets: matched.length,
    sufficientMarkets: sufficient.length,
    totalCompleteListings: matched.reduce((acc, i) => acc + i.mainCount, 0),
    totalTrapsFiltered: matched.reduce((acc, i) => acc + i.trapCount, 0),
    categoryBandUsd:
      sortedMedians.length > 0
        ? {
            q1MarketMedian: quantile(sortedMedians, 0.25)!,
            medianOfMedians: quantile(sortedMedians, 0.5)!,
            q3MarketMedian: quantile(sortedMedians, 0.75)!,
            lowestMarketMedian: sortedMedians[0],
            highestMarketMedian: sortedMedians[sortedMedians.length - 1],
          }
        : null,
    topMarkets: ordered.slice(0, limit).map((item) => ({
      slug: item.slug,
      name: item.name,
      categoryName: item.categoryName,
      fairBandUsd:
        item.sampleSufficient && item.fairLow != null && item.median != null && item.fairHigh != null
          ? { low: item.fairLow, median: item.median, high: item.fairHigh }
          : null,
      mainUnitCount: item.mainCount,
      trapListingCount: item.trapCount,
      citationUrl: client.priceUrl(item.slug),
    })),
    citationUrl,
  };
}
