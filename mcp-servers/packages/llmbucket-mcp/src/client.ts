export interface LlmBucketEntry {
  section: string;
  label: string;
  url: string;
  summary: string;
}

export interface TokenCostBreakdown {
  inputTokensMillions: number;
  outputTokensMillions: number;
  cacheHitRatio: number;
  uncachedInputCostUsd: number;
  cachedInputCostUsd: number;
  outputCostUsd: number;
  standardTotalUsd: number;
  batchTotalUsd: number;
  cacheSavingsUsd: number;
  effectiveBlendedPer1MUsd: number;
  recommendedPlanCheckUrl: string;
}

const DEFAULT_BASE_URL = "https://llmbucket.com";

export function parseLlmsTxtEntries(markdown: string): LlmBucketEntry[] {
  const lines = markdown.split(/\r?\n/);
  let currentSection = "Overview";
  const entries: LlmBucketEntry[] = [];
  const linkRe = /^-\s+\[([^\]]+)\]\((https?:\/\/[^)]+)\)(?::\s*(.*))?$/;

  for (const raw of lines) {
    const line = raw.trim();
    if (line.startsWith("## ")) {
      currentSection = line.slice(3).trim();
      continue;
    }
    const m = line.match(linkRe);
    if (m) {
      entries.push({
        section: currentSection,
        label: m[1].trim(),
        url: m[2].trim(),
        summary: (m[3] || "").trim(),
      });
    }
  }
  return entries;
}

export function calculateTokenBudget(input: {
  inputTokensPerMonth: number;
  outputTokensPerMonth: number;
  inputPricePer1MUsd: number;
  outputPricePer1MUsd: number;
  cacheReadPricePer1MUsd?: number;
  cacheHitRatio?: number;
  batchDiscountPct?: number;
  baseUrl?: string;
}): TokenCostBreakdown {
  const inputM = Math.max(0, input.inputTokensPerMonth) / 1_000_000;
  const outputM = Math.max(0, input.outputTokensPerMonth) / 1_000_000;
  const hitRatio = Math.min(1, Math.max(0, input.cacheHitRatio ?? 0));
  const cacheRate =
    input.cacheReadPricePer1MUsd != null
      ? Math.max(0, input.cacheReadPricePer1MUsd)
      : input.inputPricePer1MUsd * 0.1;
  const batchDiscount = Math.min(0.9, Math.max(0, (input.batchDiscountPct ?? 50) / 100));

  const uncachedInputM = inputM * (1 - hitRatio);
  const cachedInputM = inputM * hitRatio;

  const uncachedInputCostUsd = round4(uncachedInputM * input.inputPricePer1MUsd);
  const cachedInputCostUsd = round4(cachedInputM * cacheRate);
  const outputCostUsd = round4(outputM * input.outputPricePer1MUsd);
  const standardTotalUsd = round4(uncachedInputCostUsd + cachedInputCostUsd + outputCostUsd);

  const noCacheTotal = inputM * input.inputPricePer1MUsd + outputM * input.outputPricePer1MUsd;
  const cacheSavingsUsd = round4(Math.max(0, noCacheTotal - standardTotalUsd));
  const batchTotalUsd = round4(standardTotalUsd * (1 - batchDiscount));
  const totalM = inputM + outputM;
  const effectiveBlendedPer1MUsd = totalM > 0 ? round4(standardTotalUsd / totalM) : 0;
  const origin = (input.baseUrl || DEFAULT_BASE_URL).replace(/\/+$/, "");

  return {
    inputTokensMillions: round4(inputM),
    outputTokensMillions: round4(outputM),
    cacheHitRatio: hitRatio,
    uncachedInputCostUsd,
    cachedInputCostUsd,
    outputCostUsd,
    standardTotalUsd,
    batchTotalUsd,
    cacheSavingsUsd,
    effectiveBlendedPer1MUsd,
    recommendedPlanCheckUrl: `${origin}/ai-coding-plans`,
  };
}

function round4(n: number): number {
  return Math.round(n * 10_000) / 10_000;
}

export class LlmBucketClient {
  private readonly baseUrl: string;
  private cache: { fetchedAt: number; raw: string; entries: LlmBucketEntry[] } | null = null;

  constructor(baseUrl = process.env.LLMBUCKET_BASE_URL || DEFAULT_BASE_URL) {
    this.baseUrl = baseUrl.replace(/\/+$/, "");
  }

  async fetchIndex(): Promise<{ raw: string; entries: LlmBucketEntry[]; sourceUrl: string }> {
    const sourceUrl = `${this.baseUrl}/llms.txt`;
    if (this.cache && Date.now() - this.cache.fetchedAt < 10 * 60 * 1000) {
      return { raw: this.cache.raw, entries: this.cache.entries, sourceUrl };
    }
    const res = await fetch(sourceUrl, {
      headers: {
        Accept: "text/plain, text/markdown",
        "User-Agent": "llmbucket-mcp/1.0.0 (+https://llmbucket.com)",
      },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      throw new Error(`Failed to fetch ${sourceUrl}: HTTP ${res.status}`);
    }
    const raw = await res.text();
    const entries = parseLlmsTxtEntries(raw);
    this.cache = { fetchedAt: Date.now(), raw, entries };
    return { raw, entries, sourceUrl };
  }

  get origin(): string {
    return this.baseUrl;
  }
}
