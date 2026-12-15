import {
  TopUpChartClient,
  type CurrencyCode,
  type GameItem,
  type GamePack,
  type PaymentMethodId,
  type RegionCode,
} from "./client.js";
import {
  computePackOffers,
  convertFromUsd,
  REGION_META,
  round2,
} from "./pricing.js";

export function findGame(games: GameItem[], query: string): GameItem | null {
  const q = query.trim().toLowerCase();
  if (!q) return null;
  const qSlug = q.replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

  // 1. Exact slug or name
  const exact = games.find(
    (g) => g.slug.toLowerCase() === qSlug || g.name.toLowerCase() === q || g.shortName.toLowerCase() === q
  );
  if (exact) return exact;

  // 2. Substring match on slug / name / currencyName
  const partial = games.find(
    (g) =>
      g.slug.toLowerCase().includes(qSlug) ||
      g.name.toLowerCase().includes(q) ||
      g.currencyName.toLowerCase().includes(q)
  );
  if (partial) return partial;

  // 3. Token overlap
  const tokens = q
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter((t) => t.length >= 2);
  if (tokens.length === 0) return null;

  let best: { game: GameItem; hits: number } | null = null;
  for (const game of games) {
    const hay = `${game.slug} ${game.name} ${game.publisher} ${game.currencyName}`.toLowerCase();
    const hits = tokens.filter((t) => hay.includes(t)).length;
    if (hits > 0 && (!best || hits > best.hits)) {
      best = { game, hits };
    }
  }
  return best?.game ?? null;
}

export function selectGamePack(game: GameItem, packQuery?: string): GamePack {
  if (packQuery && packQuery.trim()) {
    const q = packQuery.trim().toLowerCase();
    const numeric = Number(q.replace(/[^0-9.]/g, ""));
    const exactId = game.packs.find((p) => p.id.toLowerCase() === q);
    if (exactId) return exactId;

    const labelMatch = game.packs.find((p) => p.label.toLowerCase().includes(q));
    if (labelMatch) return labelMatch;

    if (Number.isFinite(numeric) && numeric > 0) {
      const unitsMatch = game.packs.find((p) => p.currencyUnits === numeric);
      if (unitsMatch) return unitsMatch;
      // Closest official price match if caller passed e.g. "$100"
      const sortedByPrice = [...game.packs].sort(
        (a, b) => Math.abs(a.officialPriceUsd - numeric) - Math.abs(b.officialPriceUsd - numeric)
      );
      if (sortedByPrice[0]) return sortedByPrice[0];
    }
  }

  // Default to flagship non-pass pack (highest official price)
  const nonPass = game.packs.filter((p) => !p.isPass);
  return nonPass[nonPass.length - 1] ?? game.packs[0];
}

export interface CompareGameTopupRatesArgs {
  game: string;
  pack?: string;
  payment_method?: PaymentMethodId;
  region?: RegionCode;
  currency?: CurrencyCode;
  first_time_double?: boolean;
  exclude_marketplaces?: boolean;
}

export async function handleCompareGameTopupRates(
  client: TopUpChartClient,
  args: CompareGameTopupRatesArgs
) {
  const snapshot = await client.getSnapshot();
  const game = findGame(snapshot.games, args.game);

  if (!game) {
    return {
      found: false,
      query: args.game,
      updatedAt: snapshot.updatedAt,
      note: `No TopUpChart game matched "${args.game}". Rates are never fabricated.`,
      availableGamesSample: snapshot.games.slice(0, 15).map((g) => ({
        slug: g.slug,
        name: g.name,
        currencyName: g.currencyName,
        citationUrl: client.gameUrl(g.slug),
      })),
      citationUrl: `${client.baseUrl}/`,
    };
  }

  const paymentMethod: PaymentMethodId = args.payment_method ?? "card";
  const region = args.region;
  const currency: CurrencyCode =
    args.currency ?? (region ? REGION_META[region].currency : "USD");
  const firstTimeDouble = args.first_time_double ?? false;

  if (region && !game.supportedRegions.includes(region)) {
    return {
      found: true,
      regionSupported: false,
      updatedAt: snapshot.updatedAt,
      game: {
        slug: game.slug,
        name: game.name,
        publisher: game.publisher,
        currencyName: game.currencyName,
        supportedRegions: game.supportedRegions,
      },
      note: `${game.name} is not listed as supporting region "${region}" on TopUpChart. Supported regions: ${game.supportedRegions.join(", ")}.`,
      citationUrl: client.gameUrl(game.slug),
    };
  }

  const pack = selectGamePack(game, args.pack);
  const offers = computePackOffers({
    game,
    pack,
    platforms: snapshot.platforms,
    paymentMethod,
    firstTimeDouble,
    currency,
    fxRates: snapshot.fxRates,
    region,
    excludeMarketplaces: args.exclude_marketplaces ?? false,
  });

  const bestSupported = offers.find((o) => o.supportedForPayment) ?? offers[0] ?? null;

  return {
    found: true,
    regionSupported: true,
    updatedAt: snapshot.updatedAt,
    game: {
      slug: game.slug,
      name: game.name,
      publisher: game.publisher,
      category: game.categoryLabel,
      currencyName: game.currencyName,
      unitBasis: game.unitBasis,
      unitLabel: game.unitLabel,
      uidRequired: game.uidRequired,
      isGiftCard: game.isGiftCard,
      supportedRegions: game.supportedRegions,
    },
    selectedPack: {
      id: pack.id,
      label: pack.label,
      currencyUnits: pack.currencyUnits,
      standardBonusUnits: pack.standardBonusUnits,
      officialPriceUsd: pack.officialPriceUsd,
      firstTimeDoubleEligible: pack.firstTimeDoubleEligible,
    },
    availablePacks: game.packs.map((p) => ({
      id: p.id,
      label: p.label,
      officialPriceUsd: p.officialPriceUsd,
    })),
    query: {
      payment_method: paymentMethod,
      region: region ?? "all",
      currency,
      fxRateFromUsd: currency === "USD" ? 1 : snapshot.fxRates[currency] ?? null,
      first_time_double: firstTimeDouble,
    },
    bestOffer: bestSupported
      ? {
          platformSlug: bestSupported.platformSlug,
          platformName: bestSupported.platformName,
          trueTotalUsd: bestSupported.trueTotalUsd,
          trueTotalLocalFormatted: bestSupported.trueTotalLocalFormatted,
          savedVsOfficialUsd: bestSupported.savedVsOfficialUsd,
          savedVsOfficialPct: bestSupported.savedVsOfficialPct,
          safetyTier: bestSupported.safetyTier,
          uidOnlyGuaranteed: bestSupported.uidOnlyGuaranteed,
          platformCitationUrl: client.platformUrl(bestSupported.platformSlug),
        }
      : null,
    offers: offers.map((o) => ({
      ...o,
      platformCitationUrl: client.platformUrl(o.platformSlug),
    })),
    citationUrl: client.gameUrl(game.slug),
  };
}

export interface FindCheapestTopupRegionArgs {
  game: string;
  pack?: string;
  payment_method?: PaymentMethodId;
  first_time_double?: boolean;
  exclude_marketplaces?: boolean;
}

export async function handleFindCheapestTopupRegion(
  client: TopUpChartClient,
  args: FindCheapestTopupRegionArgs
) {
  const snapshot = await client.getSnapshot();
  const game = findGame(snapshot.games, args.game);

  if (!game) {
    return {
      found: false,
      query: args.game,
      updatedAt: snapshot.updatedAt,
      note: `No TopUpChart game matched "${args.game}". Regional rates are never fabricated.`,
      citationUrl: `${client.baseUrl}/`,
    };
  }

  const paymentMethod: PaymentMethodId = args.payment_method ?? "card";
  const firstTimeDouble = args.first_time_double ?? false;
  const pack = selectGamePack(game, args.pack);

  const regionalRows = game.supportedRegions.map((regionCode) => {
    const meta = REGION_META[regionCode];
    const offers = computePackOffers({
      game,
      pack,
      platforms: snapshot.platforms,
      paymentMethod,
      firstTimeDouble,
      currency: meta.currency,
      fxRates: snapshot.fxRates,
      region: regionCode,
      excludeMarketplaces: args.exclude_marketplaces ?? false,
    });
    const supportedOffers = offers.filter((o) => o.supportedForPayment);
    const best = supportedOffers[0] ?? offers[0] ?? null;
    const officialLocal = convertFromUsd(pack.officialPriceUsd, meta.currency, snapshot.fxRates);

    return {
      region: regionCode,
      regionName: meta.name,
      localCurrency: meta.currency,
      fxRateFromUsd: meta.currency === "USD" ? 1 : snapshot.fxRates[meta.currency] ?? null,
      eligiblePlatformCount: supportedOffers.length,
      eligiblePlatforms: supportedOffers.map((o) => o.platformSlug),
      officialBenchmarkUsd: pack.officialPriceUsd,
      officialBenchmarkLocalFormatted: officialLocal.formatted,
      cheapestOffer: best
        ? {
            platformSlug: best.platformSlug,
            platformName: best.platformName,
            safetyTier: best.safetyTier,
            uidOnlyGuaranteed: best.uidOnlyGuaranteed,
            listedPriceUsd: best.listedPriceUsd,
            checkoutFeeUsd: best.checkoutFeeUsd,
            trueTotalUsd: best.trueTotalUsd,
            trueTotalLocal: best.trueTotalLocal,
            trueTotalLocalFormatted: best.trueTotalLocalFormatted,
            savedVsOfficialUsd: best.savedVsOfficialUsd,
            savedVsOfficialPct: best.savedVsOfficialPct,
            platformCitationUrl: client.platformUrl(best.platformSlug),
          }
        : null,
    };
  });

  const ranked = [...regionalRows].sort((a, b) => {
    const aUsd = a.cheapestOffer?.trueTotalUsd ?? Number.POSITIVE_INFINITY;
    const bUsd = b.cheapestOffer?.trueTotalUsd ?? Number.POSITIVE_INFINITY;
    if (Math.abs(aUsd - bUsd) > 0.005) return aUsd - bUsd;
    return b.eligiblePlatformCount - a.eligiblePlatformCount;
  });

  const minUsd = ranked[0]?.cheapestOffer?.trueTotalUsd ?? null;
  const maxUsd =
    ranked.length > 0 ? ranked[ranked.length - 1].cheapestOffer?.trueTotalUsd ?? null : null;
  const tiedCheapestRegions =
    minUsd != null
      ? ranked
          .filter((r) => r.cheapestOffer && Math.abs(r.cheapestOffer.trueTotalUsd - minUsd) <= 0.005)
          .map((r) => r.region)
      : [];

  const spreadUsd = minUsd != null && maxUsd != null ? round2(maxUsd - minUsd) : 0;

  return {
    found: true,
    updatedAt: snapshot.updatedAt,
    game: {
      slug: game.slug,
      name: game.name,
      publisher: game.publisher,
      currencyName: game.currencyName,
      isGiftCard: game.isGiftCard,
      supportedRegions: game.supportedRegions,
    },
    selectedPack: {
      id: pack.id,
      label: pack.label,
      officialPriceUsd: pack.officialPriceUsd,
    },
    paymentMethod,
    cheapestRegionSummary: {
      cheapestTrueTotalUsd: minUsd,
      cheapestRegions: tiedCheapestRegions,
      regionalUsdSpread: spreadUsd,
      pricingNote:
        spreadUsd === 0
          ? "TopUpChart benchmarks USD-denominated global UID/gift-card checkouts converted with live FX rates. All tied regions share the lowest USD post-fee checkout total; local-currency totals reflect live FX conversion without invented regional markups."
          : `Lowest USD post-fee total ($${minUsd?.toFixed(2)}) is available in ${tiedCheapestRegions.join(", ").toUpperCase()} — $${spreadUsd.toFixed(2)} lower than regions without marketplace/partner coverage.`,
    },
    regions: ranked,
    citationUrl: client.gameUrl(game.slug),
  };
}
