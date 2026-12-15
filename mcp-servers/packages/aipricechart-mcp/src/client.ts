export type CurrencyCode = "USD" | "EUR" | "GBP" | "JPY" | "CNY" | "KRW";

export interface CatalogIndexEntry {
  slug: string;
  name: string;
  url: string;
  kind: "model" | "pricing" | "compare" | "provider";
}

export interface AIPriceChartIndex {
  updatedAt: string;
  models: CatalogIndexEntry[];
  tools: CatalogIndexEntry[];
  comparisons: CatalogIndexEntry[];
  providers: CatalogIndexEntry[];
}

export interface LlmModelMeta {
  slug: string;
  name: string;
  vendorKey: string;
  vendorName: string;
  intelligenceIndex?: number | null;
  medianTps?: number | null;
  gpqaPct?: number | null;
  paramsB?: number | null;
}

export interface LlmOffer {
  id: string;
  modelSlug: string;
  providerId: string;
  providerName: string;
  channel: string;
  tierLabel: string;
  inputPer1M: number;
  outputPer1M: number;
  cacheReadPer1M?: number | null;
  batchInputPer1M?: number | null;
  batchOutputPer1M?: number | null;
  topUpFeePct?: number | null;
  offerUrl?: string | null;
}

export interface AigcModelMeta {
  slug: string;
  name: string;
  shortName?: string;
  vendorKey: string;
  vendorName: string;
  modality: "video" | "image" | "audio" | string;
  arenaElo?: number | null;
  werPct?: number | null;
}

export interface AigcOffer {
  id: string;
  modelSlug: string;
  providerId: string;
  providerName: string;
  channel: string;
  modality: string;
  tierLabel: string;
  unitPriceUsd: number;
  unitLabel: string;
  resolutionRates?: Record<string, number> | null;
  pricingScope?: string | null;
  offerUrl?: string | null;
}

export interface CreditPlanRoute {
  id: string;
  modelSlug: string;
  modality: string;
  providerId: string;
  providerName: string;
  planName: string;
  monthlyPriceUsd: number;
  annualMonthlyPriceUsd?: number | null;
  annualDiscountPct?: number | null;
  creditsPerMonth?: number | null;
  creditsPerUnit?: number | null;
  creditsByResolution?: Record<string, number> | null;
  unitKind?: string | null;
  creditsRollover?: boolean | null;
  poolValueUsd?: number | null;
  rollingCaps?: string | null;
  sourceUrl?: string | null;
  formulaNote?: string | null;
}

export interface SubscriptionTier {
  name: string;
  monthlyUsd: number;
  annualMonthlyUsd?: number | null;
  allowance?: string | null;
}

export interface SubVsApiSpec {
  planName: string;
  planMonthlyUsd: number;
  apiModelSlug: string;
  apiKind: string;
  unitLabelEn?: string;
  tokensInPerTurn?: number;
  tokensOutPerTurn?: number;
}

export interface SubToolMeta {
  slug: string;
  name: string;
  shortName?: string;
  category: string;
  pricingUrl?: string | null;
  startingSubUsd?: number | null;
  tiers?: SubscriptionTier[];
  subVsApiSpec?: SubVsApiSpec | null;
}

export interface ModelPageSnapshot {
  slug: string;
  updatedAt: string;
  fxRates: Partial<Record<CurrencyCode, number>>;
  llmModel: LlmModelMeta | null;
  llmOffers: LlmOffer[];
  aigcModel: AigcModelMeta | null;
  aigcOffers: AigcOffer[];
  creditRoutes: CreditPlanRoute[];
}

export interface ToolPricingSnapshot {
  slug: string;
  updatedAt: string;
  fxRates: Partial<Record<CurrencyCode, number>>;
  tool: SubToolMeta | null;
  tiers: SubscriptionTier[];
  llmModels: LlmModelMeta[];
  llmOffers: LlmOffer[];
  aigcModels: AigcModelMeta[];
  aigcOffers: AigcOffer[];
  creditRoutes: CreditPlanRoute[];
}

export interface AIPriceChartClientOptions {
  baseUrl?: string;
  cacheTtlMs?: number;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

const DEFAULT_BASE_URL = "https://aipricechart.com";
const DEFAULT_CACHE_TTL_MS = 5 * 60 * 1000;
const DEFAULT_TIMEOUT_MS = 12_000;

/**
 * Recursively converts Next.js RSC "$undefined" sentinel strings into null.
 */
export function cleanRscValue<T>(value: T): T {
  if (value === ("$undefined" as unknown)) {
    return null as unknown as T;
  }
  if (Array.isArray(value)) {
    return value.map((item) => cleanRscValue(item)) as unknown as T;
  }
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = cleanRscValue(v);
    }
    return out as T;
  }
  return value;
}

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
              const parsed = JSON.parse(text.slice(start, i + 1)) as T;
              return cleanRscValue(parsed);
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

export function extractNonEmptyArrayAfterKey<T>(text: string, key: string): T[] {
  let searchFrom = 0;
  let fallback: T[] = [];
  while (searchFrom < text.length) {
    const idx = text.indexOf(key, searchFrom);
    if (idx === -1) return fallback;
    let start = idx + key.length;
    while (start < text.length && /\s/.test(text[start])) start++;
    if (text[start] !== "[") {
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
        } else if (ch === "[") {
          depth++;
        } else if (ch === "]") {
          depth--;
          if (depth === 0) {
            try {
              const parsed = cleanRscValue(JSON.parse(text.slice(start, i + 1)) as T[]);
              if (Array.isArray(parsed)) {
                if (parsed.length > 0) return parsed;
                fallback = parsed;
              }
            } catch {
              // keep scanning
            }
            break;
          }
        }
      }
    }
    searchFrom = idx + key.length;
  }
  return fallback;
}

export function extractRscPayload(html: string): string {
  const chunkMatches = [...html.matchAll(/self\.__next_f\.push\(\[1,"((?:[^"\\]|\\.)*)"\]\)/g)];
  return chunkMatches
    .map((m) => {
      try {
        return JSON.parse(`"${m[1]}"`) as string;
      } catch {
        return "";
      }
    })
    .join("");
}

export function parseLlmsTxtIndex(text: string): AIPriceChartIndex {
  const updatedMatch = text.match(/Last updated:\s*(\d{4}-\d{2}-\d{2})/i);
  const models: CatalogIndexEntry[] = [];
  const tools: CatalogIndexEntry[] = [];
  const comparisons: CatalogIndexEntry[] = [];
  const providers: CatalogIndexEntry[] = [];

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    const m = line.match(/^-\s+(.+?):\s+(https:\/\/[^\s]+)$/);
    if (!m) continue;
    const rawLabel = m[1].trim();
    const url = m[2].trim();

    const modelMatch = url.match(/\/models\/([^/?#]+)$/);
    if (modelMatch) {
      models.push({
        slug: decodeURIComponent(modelMatch[1]),
        name: rawLabel.replace(/\s+Cross-Provider Pricing$/i, "").trim(),
        url,
        kind: "model",
      });
      continue;
    }
    const pricingMatch = url.match(/\/pricing\/([^/?#]+)$/);
    if (pricingMatch) {
      tools.push({
        slug: decodeURIComponent(pricingMatch[1]),
        name: rawLabel.replace(/\s+Pricing$/i, "").trim(),
        url,
        kind: "pricing",
      });
      continue;
    }
    const compareMatch = url.match(/\/compare\/([^/?#]+)$/);
    if (compareMatch) {
      comparisons.push({
        slug: decodeURIComponent(compareMatch[1]),
        name: rawLabel,
        url,
        kind: "compare",
      });
      continue;
    }
    const provMatch = url.match(/\/providers\/([^/?#]+)$/);
    if (provMatch) {
      providers.push({
        slug: decodeURIComponent(provMatch[1]),
        name: rawLabel,
        url,
        kind: "provider",
      });
    }
  }

  return {
    updatedAt: updatedMatch?.[1] ?? "unknown",
    models,
    tools,
    comparisons,
    providers,
  };
}

export function parseModelPageHtml(slug: string, html: string): ModelPageSnapshot {
  const rsc = extractRscPayload(html);
  const llmModels = extractNonEmptyArrayAfterKey<LlmModelMeta>(rsc, '"llmModels":');
  const llmOffers = extractNonEmptyArrayAfterKey<LlmOffer>(rsc, '"llmOffers":');
  const aigcModels = extractNonEmptyArrayAfterKey<AigcModelMeta>(rsc, '"aigcModels":');
  const aigcOffers = extractNonEmptyArrayAfterKey<AigcOffer>(rsc, '"aigcOffers":');
  const creditRoutes = extractNonEmptyArrayAfterKey<CreditPlanRoute>(rsc, '"creditRoutes":');
  const fxRates = extractJsonAfterKey<Partial<Record<CurrencyCode, number>>>(rsc, '"fxRates":') ?? { USD: 1 };
  const updatedMatch =
    rsc.match(/"fxDate":"(\d{4}-\d{2}-\d{2})"/) ??
    html.match(/Snapshot as of[^0-9]*(\d{4}-\d{2}-\d{2})/i);

  const llmModel = llmModels.find((m) => m.slug === slug) ?? llmModels[0] ?? null;
  const aigcModel = aigcModels.find((m) => m.slug === slug) ?? aigcModels[0] ?? null;

  if (!llmModel && !aigcModel && llmOffers.length === 0 && aigcOffers.length === 0) {
    throw new Error(`No live model pricing payload found on aipricechart.com/models/${slug}`);
  }

  return {
    slug: llmModel?.slug ?? aigcModel?.slug ?? slug,
    updatedAt: updatedMatch?.[1] ?? "unknown",
    fxRates,
    llmModel,
    llmOffers,
    aigcModel,
    aigcOffers,
    creditRoutes,
  };
}

export function parseToolPricingHtml(slug: string, html: string): ToolPricingSnapshot {
  const rsc = extractRscPayload(html);
  const subTools = extractNonEmptyArrayAfterKey<SubToolMeta>(rsc, '"subTools":');
  const tiers = extractNonEmptyArrayAfterKey<SubscriptionTier>(rsc, '"tiers":');
  const llmModels = extractNonEmptyArrayAfterKey<LlmModelMeta>(rsc, '"llmModels":');
  const llmOffers = extractNonEmptyArrayAfterKey<LlmOffer>(rsc, '"llmOffers":');
  const aigcModels = extractNonEmptyArrayAfterKey<AigcModelMeta>(rsc, '"aigcModels":');
  const aigcOffers = extractNonEmptyArrayAfterKey<AigcOffer>(rsc, '"aigcOffers":');
  const creditRoutes = extractNonEmptyArrayAfterKey<CreditPlanRoute>(rsc, '"creditRoutes":');
  const fxRates = extractJsonAfterKey<Partial<Record<CurrencyCode, number>>>(rsc, '"fxRates":') ?? { USD: 1 };
  const updatedMatch =
    rsc.match(/"fxDate":"(\d{4}-\d{2}-\d{2})"/) ??
    html.match(/Snapshot as of[^0-9]*(\d{4}-\d{2}-\d{2})/i);

  const tool =
    subTools.find((t) => t.slug.toLowerCase() === slug.toLowerCase()) ??
    (tiers.length > 0
      ? {
          slug,
          name: slug,
          category: llmOffers.length > 0 ? "llm" : "ai_tool",
          tiers,
        }
      : null);

  if (!tool && tiers.length === 0 && creditRoutes.length === 0) {
    throw new Error(`No live subscription pricing payload found on aipricechart.com/pricing/${slug}`);
  }

  return {
    slug: tool?.slug ?? slug,
    updatedAt: updatedMatch?.[1] ?? "unknown",
    fxRates,
    tool,
    tiers: tiers.length > 0 ? tiers : tool?.tiers ?? [],
    llmModels,
    llmOffers,
    aigcModels,
    aigcOffers,
    creditRoutes,
  };
}

export class AIPriceChartClient {
  readonly baseUrl: string;
  private readonly cacheTtlMs: number;
  private readonly timeoutMs: number;
  private readonly fetchImpl: typeof fetch;
  private indexCache: { data: AIPriceChartIndex; fetchedAt: number } | null = null;
  private modelCache = new Map<string, { data: ModelPageSnapshot; fetchedAt: number }>();
  private toolCache = new Map<string, { data: ToolPricingSnapshot; fetchedAt: number }>();

  constructor(options: AIPriceChartClientOptions = {}) {
    const rawBase = options.baseUrl ?? process.env.AIPRICECHART_BASE_URL ?? DEFAULT_BASE_URL;
    this.baseUrl = rawBase.replace(/\/+$/, "");
    const envTtl = Number(process.env.AIPRICECHART_CACHE_TTL_MS);
    this.cacheTtlMs =
      options.cacheTtlMs ??
      (Number.isFinite(envTtl) && envTtl > 0 ? envTtl : DEFAULT_CACHE_TTL_MS);
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  modelUrl(slug: string): string {
    return `${this.baseUrl}/models/${encodeURIComponent(slug)}`;
  }

  pricingUrl(slug: string): string {
    return `${this.baseUrl}/pricing/${encodeURIComponent(slug)}`;
  }

  compareUrl(slug: string): string {
    return `${this.baseUrl}/compare/${encodeURIComponent(slug)}`;
  }

  private async fetchText(path: string, accept: string): Promise<{ status: number; text: string }> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const res = await this.fetchImpl(`${this.baseUrl}${path}`, {
        method: "GET",
        headers: {
          Accept: accept,
          "User-Agent": "aipricechart-mcp/1.0.0 (+https://aipricechart.com)",
        },
        signal: controller.signal,
      });
      const text = await res.text();
      return { status: res.status, text };
    } finally {
      clearTimeout(timer);
    }
  }

  async getIndex(forceRefresh = false): Promise<AIPriceChartIndex> {
    const now = Date.now();
    if (!forceRefresh && this.indexCache && now - this.indexCache.fetchedAt < this.cacheTtlMs) {
      return this.indexCache.data;
    }
    const { status, text } = await this.fetchText("/llms.txt", "text/plain, text/markdown");
    if (status < 200 || status >= 300) {
      throw new Error(`AIPriceChart /llms.txt returned HTTP ${status}`);
    }
    const data = parseLlmsTxtIndex(text);
    this.indexCache = { data, fetchedAt: now };
    return data;
  }

  async getModelSnapshot(slug: string, forceRefresh = false): Promise<ModelPageSnapshot | null> {
    const clean = slug.trim();
    const now = Date.now();
    const cached = this.modelCache.get(clean);
    if (!forceRefresh && cached && now - cached.fetchedAt < this.cacheTtlMs) {
      return cached.data;
    }
    const { status, text } = await this.fetchText(
      `/models/${encodeURIComponent(clean)}`,
      "text/html,application/xhtml+xml"
    );
    if (status === 404) {
      return null;
    }
    if (status < 200 || status >= 300) {
      throw new Error(`AIPriceChart /models/${clean} returned HTTP ${status}`);
    }
    const data = parseModelPageHtml(clean, text);
    this.modelCache.set(clean, { data, fetchedAt: now });
    return data;
  }

  async getToolPricingSnapshot(slug: string, forceRefresh = false): Promise<ToolPricingSnapshot | null> {
    const clean = slug.trim().toLowerCase();
    const now = Date.now();
    const cached = this.toolCache.get(clean);
    if (!forceRefresh && cached && now - cached.fetchedAt < this.cacheTtlMs) {
      return cached.data;
    }
    const { status, text } = await this.fetchText(
      `/pricing/${encodeURIComponent(clean)}`,
      "text/html,application/xhtml+xml"
    );
    if (status === 404) {
      return null;
    }
    if (status < 200 || status >= 300) {
      throw new Error(`AIPriceChart /pricing/${clean} returned HTTP ${status}`);
    }
    const data = parseToolPricingHtml(clean, text);
    this.toolCache.set(clean, { data, fetchedAt: now });
    return data;
  }
}
