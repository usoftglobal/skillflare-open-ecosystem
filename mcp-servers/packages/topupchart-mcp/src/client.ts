export type PaymentMethodId = "card" | "paypal" | "apple-pay" | "razer-gold";

export type RegionCode = "us" | "gb" | "eu" | "ca" | "au" | "sg" | "jp";

export type CurrencyCode =
  | "USD"
  | "EUR"
  | "GBP"
  | "JPY"
  | "CNY"
  | "KRW"
  | "HKD"
  | "SGD"
  | "CAD"
  | "AUD"
  | "CHF"
  | "INR";

export interface PaymentFeeSchedule {
  percent: number;
  fixedUsd: number;
  supported: boolean;
  note?: string;
}

export interface TopUpPlatform {
  slug: string;
  name: string;
  shortName: string;
  safetyTier: "official-store" | "official-partner" | "verified-uid" | "marketplace" | string;
  safetyLabel: string;
  isOfficialBenchmark: boolean;
  uidOnlyGuaranteed: boolean;
  requiresAccountLogin: boolean;
  typicalDiscountRange?: string;
  deliverySpeed?: string;
  razerSilverRebatePct?: number;
  checkoutFees: Record<PaymentMethodId, PaymentFeeSchedule>;
  supportedRegions?: RegionCode[];
}

export interface PlatformOffer {
  platformSlug: string;
  listedPriceUsd: number;
  bonusUnits?: number;
  deliveryMethod: string;
  deliveryMinutes: string;
  inStock: boolean;
  note?: string;
}

export interface GamePack {
  id: string;
  label: string;
  currencyUnits: number;
  standardBonusUnits: number;
  firstTimeDoubleEligible: boolean;
  officialPriceUsd: number;
  isPass?: boolean;
  passDescription?: string;
  offers: PlatformOffer[];
}

export interface GameItem {
  slug: string;
  name: string;
  shortName: string;
  publisher: string;
  category: string;
  categoryLabel: string;
  isGiftCard: boolean;
  currencyName: string;
  unitBasis: number;
  unitLabel: string;
  uidRequired: boolean;
  supportsFirstTimeDouble: boolean;
  supportedRegions: RegionCode[];
  packs: GamePack[];
}

export interface TopUpLiveSnapshot {
  updatedAt: string;
  games: GameItem[];
  platforms: TopUpPlatform[];
  fxRates: Partial<Record<CurrencyCode, number>>;
}

export interface TopUpChartClientOptions {
  baseUrl?: string;
  cacheTtlMs?: number;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

const DEFAULT_BASE_URL = "https://topupchart.com";
const DEFAULT_CACHE_TTL_MS = 5 * 60 * 1000;
const DEFAULT_TIMEOUT_MS = 12_000;

/**
 * Extracts a balanced JSON object or array immediately following `key` inside a
 * Next.js RSC stream string.
 */
export function extractJsonAfterKey<T>(text: string, key: string): T | null {
  let searchFrom = 0;
  while (searchFrom < text.length) {
    const idx = text.indexOf(key, searchFrom);
    if (idx === -1) return null;
    let start = idx + key.length;
    while (start < text.length && /\s/.test(text[start])) start++;
    const open = text[start];
    const close = open === "[" ? "]" : open === "{" ? "}" : null;
    if (!close) {
      searchFrom = idx + key.length;
      continue;
    }

    let depth = 0;
    let inStr = false;
    let escaped = false;
    for (let i = start; i < text.length; i++) {
      const ch = text[i];
      if (inStr) {
        if (escaped) {
          escaped = false;
        } else if (ch === "\\") {
          escaped = true;
        } else if (ch === '"') {
          inStr = false;
        }
      } else {
        if (ch === '"') {
          inStr = true;
        } else if (ch === open) {
          depth++;
        } else if (ch === close) {
          depth--;
          if (depth === 0) {
            try {
              return JSON.parse(text.slice(start, i + 1)) as T;
            } catch {
              break;
            }
          }
        }
      }
    }
    searchFrom = idx + key.length;
  }
  return null;
}

export function parseTopUpHtmlSnapshot(html: string): TopUpLiveSnapshot {
  const chunkMatches = [...html.matchAll(/self\.__next_f\.push\(\[1,"((?:[^"\\]|\\.)*)"\]\)/g)];
  const rsc = chunkMatches
    .map((m) => {
      try {
        return JSON.parse(`"${m[1]}"`) as string;
      } catch {
        return "";
      }
    })
    .join("");

  const games = extractJsonAfterKey<GameItem[]>(rsc, '"games":');
  const platforms = extractJsonAfterKey<TopUpPlatform[]>(rsc, '"platforms":');
  const fxRates = extractJsonAfterKey<Partial<Record<CurrencyCode, number>>>(
    rsc,
    '"initialFxRates":'
  );
  const updatedMatch = rsc.match(/"updatedAt":"(\d{4}-\d{2}-\d{2})"/);

  if (!Array.isArray(games) || games.length === 0 || !Array.isArray(platforms) || platforms.length === 0) {
    throw new Error("Could not extract live games/platforms catalog from topupchart.com HTML");
  }

  return {
    updatedAt: updatedMatch?.[1] ?? "unknown",
    games,
    platforms,
    fxRates: fxRates ?? { USD: 1 },
  };
}

export class TopUpChartClient {
  readonly baseUrl: string;
  private readonly cacheTtlMs: number;
  private readonly timeoutMs: number;
  private readonly fetchImpl: typeof fetch;
  private cache: { data: TopUpLiveSnapshot; fetchedAt: number } | null = null;

  constructor(options: TopUpChartClientOptions = {}) {
    const rawBase = options.baseUrl ?? process.env.TOPUPCHART_BASE_URL ?? DEFAULT_BASE_URL;
    this.baseUrl = rawBase.replace(/\/+$/, "");
    const envTtl = Number(process.env.TOPUPCHART_CACHE_TTL_MS);
    this.cacheTtlMs =
      options.cacheTtlMs ??
      (Number.isFinite(envTtl) && envTtl > 0 ? envTtl : DEFAULT_CACHE_TTL_MS);
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  gameUrl(slug: string): string {
    return `${this.baseUrl}/games/${encodeURIComponent(slug)}`;
  }

  platformUrl(slug: string): string {
    return `${this.baseUrl}/platforms/${encodeURIComponent(slug)}`;
  }

  async getSnapshot(forceRefresh = false): Promise<TopUpLiveSnapshot> {
    const now = Date.now();
    if (!forceRefresh && this.cache && now - this.cache.fetchedAt < this.cacheTtlMs) {
      return this.cache.data;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const res = await this.fetchImpl(`${this.baseUrl}/`, {
        method: "GET",
        headers: {
          Accept: "text/html,application/xhtml+xml",
          "User-Agent": "topupchart-mcp/1.0.0 (+https://topupchart.com)",
        },
        signal: controller.signal,
      });
      if (!res.ok) {
        throw new Error(`TopUpChart returned HTTP ${res.status}`);
      }
      const html = await res.text();
      const data = parseTopUpHtmlSnapshot(html);
      this.cache = { data, fetchedAt: now };
      return data;
    } finally {
      clearTimeout(timer);
    }
  }
}
