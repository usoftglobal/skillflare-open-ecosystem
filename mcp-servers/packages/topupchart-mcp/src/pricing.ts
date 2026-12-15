import type {
  CurrencyCode,
  GameItem,
  GamePack,
  PaymentMethodId,
  PlatformOffer,
  RegionCode,
  TopUpPlatform,
} from "./client.js";

export interface RegionMeta {
  code: RegionCode;
  name: string;
  currency: CurrencyCode;
}

export const REGION_META: Record<RegionCode, RegionMeta> = {
  us: { code: "us", name: "United States", currency: "USD" },
  gb: { code: "gb", name: "United Kingdom", currency: "GBP" },
  eu: { code: "eu", name: "European Union", currency: "EUR" },
  ca: { code: "ca", name: "Canada", currency: "CAD" },
  au: { code: "au", name: "Australia", currency: "AUD" },
  sg: { code: "sg", name: "Singapore", currency: "SGD" },
  jp: { code: "jp", name: "Japan", currency: "JPY" },
};

export const CURRENCY_META: Record<CurrencyCode, { symbol: string; decimals: number }> = {
  USD: { symbol: "$", decimals: 2 },
  EUR: { symbol: "€", decimals: 2 },
  GBP: { symbol: "£", decimals: 2 },
  JPY: { symbol: "¥", decimals: 0 },
  CNY: { symbol: "¥", decimals: 2 },
  KRW: { symbol: "₩", decimals: 0 },
  HKD: { symbol: "HK$", decimals: 2 },
  SGD: { symbol: "S$", decimals: 2 },
  CAD: { symbol: "C$", decimals: 2 },
  AUD: { symbol: "A$", decimals: 2 },
  CHF: { symbol: "CHF ", decimals: 2 },
  INR: { symbol: "₹", decimals: 0 },
};

const ALL_REGIONS: RegionCode[] = ["us", "gb", "eu", "ca", "au", "sg", "jp"];
const MARKETPLACE_REGIONS: RegionCode[] = ["us", "gb", "eu", "ca", "au"];

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function getPlatformSupportedRegions(platform: TopUpPlatform): RegionCode[] {
  if (Array.isArray(platform.supportedRegions) && platform.supportedRegions.length > 0) {
    return platform.supportedRegions;
  }
  return platform.safetyTier === "marketplace" ? MARKETPLACE_REGIONS : ALL_REGIONS;
}

export function convertFromUsd(
  amountUsd: number,
  currency: CurrencyCode,
  fxRates: Partial<Record<CurrencyCode, number>>
): { amount: number | null; formatted: string | null; rateUsed: number | null } {
  const rate = currency === "USD" ? 1 : fxRates[currency];
  if (typeof rate !== "number" || !Number.isFinite(rate) || rate <= 0) {
    return { amount: null, formatted: null, rateUsed: null };
  }
  const meta = CURRENCY_META[currency] ?? { symbol: `${currency} `, decimals: 2 };
  const factor = Math.pow(10, meta.decimals);
  const amount = Math.round(amountUsd * rate * factor) / factor;
  const formatted = `${meta.symbol}${amount.toFixed(meta.decimals)}`;
  return { amount, formatted, rateUsed: rate };
}

export function computeEffectiveUnits(
  pack: GamePack,
  offer: PlatformOffer,
  firstTimeDouble: boolean
): number {
  const extraPlatformBonus = offer.bonusUnits ?? 0;
  if (firstTimeDouble && pack.firstTimeDoubleEligible) {
    return pack.currencyUnits * 2 + extraPlatformBonus;
  }
  return pack.currencyUnits + pack.standardBonusUnits + extraPlatformBonus;
}

export interface ComputedTopUpOffer {
  platformSlug: string;
  platformName: string;
  safetyTier: string;
  safetyLabel: string;
  isOfficialBenchmark: boolean;
  uidOnlyGuaranteed: boolean;
  requiresAccountLogin: boolean;
  deliveryMethod: string;
  deliveryMinutes: string;
  inStock: boolean;
  supportedForPayment: boolean;
  paymentNote: string | null;
  listedPriceUsd: number;
  feePercent: number;
  feeFixedUsd: number;
  checkoutFeeUsd: number;
  trueTotalUsd: number;
  localCurrency: CurrencyCode;
  trueTotalLocal: number | null;
  trueTotalLocalFormatted: string | null;
  effectiveUnits: number;
  effectiveCostPerBasisUsd: number;
  officialBenchmarkUsd: number;
  savedVsOfficialUsd: number;
  savedVsOfficialPct: number;
  razerSilverValueUsd: number;
  exceedsOfficial: boolean;
  supportedRegions: RegionCode[];
}

export function computePackOffers(params: {
  game: GameItem;
  pack: GamePack;
  platforms: TopUpPlatform[];
  paymentMethod: PaymentMethodId;
  firstTimeDouble: boolean;
  currency: CurrencyCode;
  fxRates: Partial<Record<CurrencyCode, number>>;
  region?: RegionCode;
  excludeMarketplaces?: boolean;
}): ComputedTopUpOffer[] {
  const {
    game,
    pack,
    platforms,
    paymentMethod,
    firstTimeDouble,
    currency,
    fxRates,
    region,
    excludeMarketplaces = false,
  } = params;

  const platformMap = new Map(platforms.map((p) => [p.slug, p]));
  const rows: ComputedTopUpOffer[] = [];

  for (const offer of pack.offers) {
    if (!offer.inStock) continue;
    const platform = platformMap.get(offer.platformSlug);
    if (!platform) continue;
    if (excludeMarketplaces && platform.safetyTier === "marketplace") continue;

    const platformRegions = getPlatformSupportedRegions(platform);
    if (region && !platformRegions.includes(region)) continue;

    const feeCfg = platform.checkoutFees[paymentMethod];
    if (!feeCfg) continue;
    const supported = feeCfg.supported;
    const activeFee = supported ? feeCfg : platform.checkoutFees.card;
    const checkoutFeeUsd = round2(
      offer.listedPriceUsd * (activeFee.percent / 100) + activeFee.fixedUsd
    );
    const trueTotalUsd = round2(offer.listedPriceUsd + checkoutFeeUsd);
    const effectiveUnits = computeEffectiveUnits(pack, offer, firstTimeDouble);
    const effectiveCostPerBasisUsd =
      effectiveUnits > 0 ? round2((trueTotalUsd / effectiveUnits) * game.unitBasis * 100) / 100 : trueTotalUsd;

    const savedVsOfficialUsd = round2(pack.officialPriceUsd - trueTotalUsd);
    const savedVsOfficialPct =
      pack.officialPriceUsd > 0 ? round2((savedVsOfficialUsd / pack.officialPriceUsd) * 100) : 0;

    const razerSilverValueUsd =
      platform.razerSilverRebatePct && supported
        ? round2(trueTotalUsd * (platform.razerSilverRebatePct / 100))
        : 0;

    const localConv = convertFromUsd(trueTotalUsd, currency, fxRates);

    rows.push({
      platformSlug: platform.slug,
      platformName: platform.name,
      safetyTier: platform.safetyTier,
      safetyLabel: platform.safetyLabel,
      isOfficialBenchmark: platform.isOfficialBenchmark,
      uidOnlyGuaranteed: platform.uidOnlyGuaranteed,
      requiresAccountLogin: platform.requiresAccountLogin,
      deliveryMethod: offer.deliveryMethod,
      deliveryMinutes: offer.deliveryMinutes,
      inStock: offer.inStock,
      supportedForPayment: supported,
      paymentNote: feeCfg.note ?? null,
      listedPriceUsd: offer.listedPriceUsd,
      feePercent: activeFee.percent,
      feeFixedUsd: activeFee.fixedUsd,
      checkoutFeeUsd,
      trueTotalUsd,
      localCurrency: currency,
      trueTotalLocal: localConv.amount,
      trueTotalLocalFormatted: localConv.formatted,
      effectiveUnits,
      effectiveCostPerBasisUsd,
      officialBenchmarkUsd: pack.officialPriceUsd,
      savedVsOfficialUsd,
      savedVsOfficialPct,
      razerSilverValueUsd,
      exceedsOfficial: !platform.isOfficialBenchmark && trueTotalUsd > pack.officialPriceUsd + 0.005,
      supportedRegions: platformRegions,
    });
  }

  return rows.sort((a, b) => {
    if (a.supportedForPayment !== b.supportedForPayment) {
      return a.supportedForPayment ? -1 : 1;
    }
    if (Math.abs(a.trueTotalUsd - b.trueTotalUsd) > 0.005) {
      return a.trueTotalUsd - b.trueTotalUsd;
    }
    return a.effectiveCostPerBasisUsd - b.effectiveCostPerBasisUsd;
  });
}
