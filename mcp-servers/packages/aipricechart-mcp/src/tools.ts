import {
  AIPriceChartClient,
  type CatalogIndexEntry,
  type CurrencyCode,
} from "./client.js";
import {
  evaluateTiersAgainstApi,
  getFxRate,
  normalizeCreditPlan,
  normalizeLlmOffer,
  roundMoney,
  type WorkloadRatioPreset,
} from "./pricing.js";

function normalizeQuery(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9.]+/g, " ").trim();
}

function resolveCatalogSlug(query: string, entries: CatalogIndexEntry[]): CatalogIndexEntry | null {
  const raw = query.trim().toLowerCase();
  const norm = normalizeQuery(query);
  if (!norm) return null;

  // 1. Exact slug match
  const exactSlug = entries.find((e) => e.slug.toLowerCase() === raw);
  if (exactSlug) return exactSlug;

  // 2. Exact normalized name or slug match
  const exactNorm = entries.find(
    (e) => normalizeQuery(e.slug) === norm || normalizeQuery(e.name) === norm
  );
  if (exactNorm) return exactNorm;

  // 3. Token overlap scoring
  const tokens = norm.split(/\s+/).filter(Boolean);
  let best: { entry: CatalogIndexEntry; score: number } | null = null;
  for (const entry of entries) {
    const hay = `${normalizeQuery(entry.slug)} ${normalizeQuery(entry.name)}`;
    let matched = 0;
    for (const tok of tokens) {
      if (hay.includes(tok)) matched++;
    }
    if (matched === 0) continue;
    const score = matched / tokens.length + (hay.startsWith(norm) ? 0.5 : 0);
    if (!best || score > best.score) {
      best = { entry, score };
    }
  }
  return best && best.score >= 0.6 ? best.entry : null;
}

export interface ListCatalogArgs {
  category?: "all" | "models" | "subscriptions" | "comparisons" | "providers";
  query?: string;
  limit?: number;
}

export async function handleListAiModelsAndTools(
  client: AIPriceChartClient,
  args: ListCatalogArgs = {}
) {
  const index = await client.getIndex();
  const category = args.category ?? "all";
  const q = normalizeQuery(args.query ?? "");
  const limit = Math.min(100, Math.max(1, args.limit ?? 30));

  const filterList = (list: CatalogIndexEntry[]) => {
    const matched = q
      ? list.filter((e) => {
          const hay = `${normalizeQuery(e.slug)} ${normalizeQuery(e.name)}`;
          return q.split(/\s+/).every((tok) => hay.includes(tok));
        })
      : list;
    return matched.slice(0, limit);
  };

  return {
    updatedAt: index.updatedAt,
    category,
    query: args.query ?? null,
    counts: {
      totalModels: index.models.length,
      totalSubscriptionTools: index.tools.length,
      totalComparisons: index.comparisons.length,
      totalProviders: index.providers.length,
    },
    models: category === "all" || category === "models" ? filterList(index.models) : undefined,
    subscriptionTools:
      category === "all" || category === "subscriptions" ? filterList(index.tools) : undefined,
    comparisons:
      category === "all" || category === "comparisons" ? filterList(index.comparisons) : undefined,
    providers:
      category === "all" || category === "providers" ? filterList(index.providers) : undefined,
    citationUrl: `${client.baseUrl}/models`,
  };
}

export interface CompareModelArgs {
  model: string;
  workload_ratio?: WorkloadRatioPreset;
  cache_hit_pct?: number;
  batch_mode?: boolean;
  currency?: CurrencyCode;
  include_credit_plans?: boolean;
}

export async function handleCompareAiModelPricing(
  client: AIPriceChartClient,
  args: CompareModelArgs
) {
  const index = await client.getIndex();
  const resolved = resolveCatalogSlug(args.model, index.models);
  const candidateSlug = resolved?.slug ?? args.model.trim().toLowerCase().replace(/\s+/g, "-");

  const snap = await client.getModelSnapshot(candidateSlug);
  if (!snap) {
    const suggestions = index.models
      .filter((m) => normalizeQuery(m.name).includes(normalizeQuery(args.model).split(" ")[0] ?? ""))
      .slice(0, 6)
      .map((m) => ({ slug: m.slug, name: m.name, url: m.url }));
    return {
      found: false,
      query: args.model,
      message: `Model '${args.model}' was not found on aipricechart.com.`,
      suggestions,
      citationUrl: `${client.baseUrl}/models`,
    };
  }

  const currency: CurrencyCode = args.currency ?? "USD";
  const fxRate = getFxRate(snap.fxRates, currency);
  const includePlans = args.include_credit_plans ?? true;

  const creditPlans = includePlans
    ? snap.creditRoutes
        .map((r) => normalizeCreditPlan(r, currency, fxRate))
        .sort((a, b) => a.monthlyPriceUsd - b.monthlyPriceUsd)
    : [];

  if (snap.llmModel || snap.llmOffers.length > 0) {
    const workloadRatio: WorkloadRatioPreset = args.workload_ratio ?? "3:1";
    const cacheHitPct = Math.min(100, Math.max(0, args.cache_hit_pct ?? 40));
    const routes = snap.llmOffers
      .map((o) =>
        normalizeLlmOffer(
          o,
          { workloadRatio, cacheHitPct, batchMode: Boolean(args.batch_mode) },
          currency,
          fxRate
        )
      )
      .sort((a, b) => a.effectiveBlendedPer1MUsd - b.effectiveBlendedPer1MUsd);

    const cheapest = routes[0] ?? null;
    const mostExpensive = routes[routes.length - 1] ?? null;
    const spreadPct =
      cheapest && mostExpensive && mostExpensive.effectiveBlendedPer1MUsd > 0
        ? roundMoney(
            ((mostExpensive.effectiveBlendedPer1MUsd - cheapest.effectiveBlendedPer1MUsd) /
              mostExpensive.effectiveBlendedPer1MUsd) *
              100,
            1
          )
        : 0;

    return {
      found: true,
      modality: "llm",
      updatedAt: snap.updatedAt,
      currency,
      fxRate,
      assumptions: {
        workloadRatio,
        cacheHitPct,
        batchMode: Boolean(args.batch_mode),
      },
      model: snap.llmModel ?? { slug: snap.slug, name: resolved?.name ?? snap.slug },
      cheapestApiRoute: cheapest,
      providerSpreadPct: spreadPct,
      apiRoutes: routes,
      creditPlans,
      citationUrl: client.modelUrl(snap.slug),
      methodologyUrl: `${client.baseUrl}/methodology`,
    };
  }

  const aigcRoutes = snap.aigcOffers
    .map((o) => ({
      providerId: o.providerId,
      providerName: o.providerName,
      channel: o.channel,
      tierLabel: o.tierLabel,
      unitPriceUsd: roundMoney(o.unitPriceUsd, 4),
      unitPriceDisplay: roundMoney(
        o.unitPriceUsd * fxRate,
        currency === "JPY" || currency === "KRW" ? 1 : 4
      ),
      unitLabel: o.unitLabel,
      currency,
      resolutionRates: o.resolutionRates ?? null,
      offerUrl: o.offerUrl ?? null,
    }))
    .sort((a, b) => a.unitPriceUsd - b.unitPriceUsd);

  return {
    found: true,
    modality: snap.aigcModel?.modality ?? aigcRoutes[0]?.tierLabel ?? "aigc",
    updatedAt: snap.updatedAt,
    currency,
    fxRate,
    model: snap.aigcModel ?? { slug: snap.slug, name: resolved?.name ?? snap.slug },
    cheapestApiRoute: aigcRoutes[0] ?? null,
    apiRoutes: aigcRoutes,
    creditPlans,
    citationUrl: client.modelUrl(snap.slug),
    methodologyUrl: `${client.baseUrl}/methodology`,
  };
}

export interface CompareSubVsApiArgs {
  tool: string;
  monthly_turns?: number;
  input_tokens_per_turn?: number;
  output_tokens_per_turn?: number;
  cache_hit_pct?: number;
  currency?: CurrencyCode;
}

export async function handleCompareSubscriptionVsApi(
  client: AIPriceChartClient,
  args: CompareSubVsApiArgs
) {
  const index = await client.getIndex();
  const resolved = resolveCatalogSlug(args.tool, index.tools);
  const candidateSlug = resolved?.slug ?? args.tool.trim().toLowerCase().replace(/\s+/g, "-");

  const snap = await client.getToolPricingSnapshot(candidateSlug);
  if (!snap) {
    return {
      found: false,
      query: args.tool,
      message: `AI tool pricing page '${args.tool}' was not found on aipricechart.com.`,
      availableTools: index.tools.slice(0, 15).map((t) => ({ slug: t.slug, name: t.name, url: t.url })),
      citationUrl: `${client.baseUrl}/compare`,
    };
  }

  const currency: CurrencyCode = args.currency ?? "USD";
  const fxRate = getFxRate(snap.fxRates, currency);
  const spec = snap.tool?.subVsApiSpec ?? null;
  const monthlyTurns = Math.max(1, args.monthly_turns ?? 500);
  const inputTokens = Math.max(100, args.input_tokens_per_turn ?? spec?.tokensInPerTurn ?? 12_000);
  const outputTokens = Math.max(50, args.output_tokens_per_turn ?? spec?.tokensOutPerTurn ?? 1_500);
  const cacheHitPct = Math.min(100, Math.max(0, args.cache_hit_pct ?? 40));

  // Choose primary direct API route matching spec.apiModelSlug (or first direct_api offer)
  const targetModelSlug = spec?.apiModelSlug ?? snap.llmModels[0]?.slug ?? "";
  const matchingOffers = snap.llmOffers.filter(
    (o) => !targetModelSlug || o.modelSlug === targetModelSlug
  );
  const benchmarkOffer =
    matchingOffers.find((o) => o.channel === "direct_api") ??
    matchingOffers[0] ??
    snap.llmOffers[0] ??
    null;

  const evaluations =
    benchmarkOffer && snap.tiers.length > 0
      ? evaluateTiersAgainstApi(
          snap.tiers,
          benchmarkOffer,
          monthlyTurns,
          inputTokens,
          outputTokens,
          cacheHitPct,
          currency,
          fxRate
        )
      : [];

  return {
    found: true,
    updatedAt: snap.updatedAt,
    currency,
    fxRate,
    tool: {
      slug: snap.slug,
      name: snap.tool?.name ?? resolved?.name ?? snap.slug,
      category: snap.tool?.category ?? "ai_tool",
      startingSubUsd: snap.tool?.startingSubUsd ?? null,
    },
    assumptions: {
      monthlyTurns,
      inputTokensPerTurn: inputTokens,
      outputTokensPerTurn: outputTokens,
      cacheHitPct,
    },
    apiBenchmarkRoute: benchmarkOffer
      ? {
          modelSlug: benchmarkOffer.modelSlug,
          providerName: benchmarkOffer.providerName,
          channel: benchmarkOffer.channel,
          inputPer1MUsd: benchmarkOffer.inputPer1M,
          outputPer1MUsd: benchmarkOffer.outputPer1M,
          cacheReadPer1MUsd: benchmarkOffer.cacheReadPer1M ?? null,
          topUpFeePct: benchmarkOffer.topUpFeePct ?? 0,
        }
      : null,
    tiers: snap.tiers,
    breakEvenAnalysis: evaluations,
    creditPlans: snap.creditRoutes
      .slice(0, 12)
      .map((r) => normalizeCreditPlan(r, currency, fxRate)),
    citationUrl: client.pricingUrl(snap.slug),
    methodologyUrl: `${client.baseUrl}/methodology`,
  };
}
