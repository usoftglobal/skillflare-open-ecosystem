export interface SearchIndexItem {
  slug: string;
  name: string;
  sectorKey: string;
  sectorName: string;
  categoryName: string;
  demandRank: number;
  fairLow: number | null;
  median: number | null;
  fairHigh: number | null;
  minMain: number | null;
  maxMain: number | null;
  trapMinPrice: number | null;
  mainCount: number;
  mainOnlyCount: number;
  accessoryCount: number;
  trapCount: number;
  sampleCount: number;
  sampleSufficient: boolean;
  minSampleThreshold: number;
  composition: {
    complete: number;
    hostOnly: number;
    accessory: number;
  };
  spreadRatio: number;
  heroImage: string | null;
  peakMonths: string[];
  isReplacementPart: boolean;
  hasPreOwnedMarket: boolean;
  usedOfferCount: number;
  usedMedianPrice: number | null;
}

export interface SearchIndexResponse {
  updatedAt: string;
  total: number;
  items: SearchIndexItem[];
}

export interface MarketOffer {
  offerId: string;
  marketSlug: string;
  marketName: string;
  title: string;
  price: number;
  condition: string;
  sourceKey?: string;
  sourceName: string;
  clickUrl: string;
  imageUrl: string | null;
  fairLow: number | null;
  fairHigh: number | null;
  median: number | null;
  belowBandPct: number | null;
}

export interface MarketOffersResponse {
  market: {
    slug: string;
    name: string;
    sectorName: string;
    fairLow: number | null;
    median: number | null;
    fairHigh: number | null;
    mainCount: number;
  };
  offers: MarketOffer[];
}

export interface BestPriceChartClientOptions {
  baseUrl?: string;
  cacheTtlMs?: number;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

const DEFAULT_BASE_URL = "https://bestpricechart.com";
const DEFAULT_CACHE_TTL_MS = 5 * 60 * 1000;
const DEFAULT_TIMEOUT_MS = 12_000;

export class BestPriceChartClient {
  readonly baseUrl: string;
  private readonly cacheTtlMs: number;
  private readonly timeoutMs: number;
  private readonly fetchImpl: typeof fetch;
  private indexCache: { data: SearchIndexResponse; fetchedAt: number } | null = null;
  private offersCache = new Map<string, { data: MarketOffersResponse; fetchedAt: number }>();

  constructor(options: BestPriceChartClientOptions = {}) {
    const rawBase = options.baseUrl ?? process.env.BESTPRICECHART_BASE_URL ?? DEFAULT_BASE_URL;
    this.baseUrl = rawBase.replace(/\/+$/, "");
    const envTtl = Number(process.env.BESTPRICECHART_CACHE_TTL_MS);
    this.cacheTtlMs =
      options.cacheTtlMs ??
      (Number.isFinite(envTtl) && envTtl > 0 ? envTtl : DEFAULT_CACHE_TTL_MS);
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  priceUrl(slug: string): string {
    return `${this.baseUrl}/prices/${encodeURIComponent(slug)}`;
  }

  categoryUrl(sectorKey: string): string {
    return `${this.baseUrl}/categories/${encodeURIComponent(sectorKey)}`;
  }

  dealCheckerUrl(): string {
    return `${this.baseUrl}/tools/deal-checker`;
  }

  private async fetchJson<T>(path: string): Promise<T> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const url = `${this.baseUrl}${path}`;
      const res = await this.fetchImpl(url, {
        method: "GET",
        headers: {
          Accept: "application/json",
          "User-Agent": "bestpricechart-mcp/1.0.0 (+https://bestpricechart.com)",
        },
        signal: controller.signal,
      });
      if (!res.ok) {
        throw new Error(`BestPriceChart API returned HTTP ${res.status} for ${path}`);
      }
      return (await res.json()) as T;
    } finally {
      clearTimeout(timer);
    }
  }

  async getSearchIndex(forceRefresh = false): Promise<SearchIndexResponse> {
    const now = Date.now();
    if (!forceRefresh && this.indexCache && now - this.indexCache.fetchedAt < this.cacheTtlMs) {
      return this.indexCache.data;
    }
    const data = await this.fetchJson<SearchIndexResponse>("/api/search-index");
    if (!data || !Array.isArray(data.items)) {
      throw new Error("Invalid search-index payload from BestPriceChart API");
    }
    this.indexCache = { data, fetchedAt: now };
    return data;
  }

  async getMarketOffers(slug: string, forceRefresh = false): Promise<MarketOffersResponse | null> {
    const normalized = slug.trim().toLowerCase();
    if (!normalized) return null;
    const now = Date.now();
    const cached = this.offersCache.get(normalized);
    if (!forceRefresh && cached && now - cached.fetchedAt < this.cacheTtlMs) {
      return cached.data;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const url = `${this.baseUrl}/api/market-offers?slug=${encodeURIComponent(normalized)}`;
      const res = await this.fetchImpl(url, {
        method: "GET",
        headers: {
          Accept: "application/json",
          "User-Agent": "bestpricechart-mcp/1.0.0 (+https://bestpricechart.com)",
        },
        signal: controller.signal,
      });
      if (res.status === 404) {
        return null;
      }
      if (!res.ok) {
        throw new Error(`BestPriceChart market-offers API returned HTTP ${res.status}`);
      }
      const data = (await res.json()) as MarketOffersResponse;
      this.offersCache.set(normalized, { data, fetchedAt: now });
      return data;
    } finally {
      clearTimeout(timer);
    }
  }
}
