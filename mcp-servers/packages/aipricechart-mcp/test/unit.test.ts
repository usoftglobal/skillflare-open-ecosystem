import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  AIPriceChartClient,
  cleanRscValue,
  parseLlmsTxtIndex,
  parseModelPageHtml,
  parseToolPricingHtml,
} from "../src/client.js";
import { normalizeLlmOffer } from "../src/pricing.js";
import {
  handleCompareAiModelPricing,
  handleCompareSubscriptionVsApi,
  handleListAiModelsAndTools,
} from "../src/tools.js";

const FIXTURE_LLMS_TXT = `# AIPriceChart
Last updated: 2026-12-15

## Flagship Model Cross-Provider Price Pages
- Claude Sonnet 5.5 Cross-Provider Pricing: https://aipricechart.com/models/claude-sonnet-5.5
- DeepSeek V4 Pro Cross-Provider Pricing: https://aipricechart.com/models/deepseek-v4-pro
- ByteDance Seedance 2.5 Cross-Provider Pricing: https://aipricechart.com/models/seedance-2-5

## Flagship AI Tool Subscription & Credit Pack Pages
- Claude Pricing: https://aipricechart.com/pricing/claude
- Cursor Pricing: https://aipricechart.com/pricing/cursor

## Head-to-Head Comparisons & Alternatives
- Claude Pro ($20/mo) vs Claude API (Pay-as-you-go): https://aipricechart.com/compare/claude-pro-vs-api

## API Provider & Credit Platform Audits
- openrouter: https://aipricechart.com/providers/openrouter
`;

function wrapRscHtml(payload: Record<string, unknown>): string {
  const escaped = JSON.stringify(JSON.stringify(payload));
  return `<html><script>self.__next_f.push([1,${escaped}])</script></html>`;
}

const FIXTURE_SONNET_HTML = wrapRscHtml({
  fxDate: "2026-12-15",
  fxRates: { USD: 1, EUR: 0.93, GBP: 0.78, JPY: 160, CNY: 6.7, KRW: 1325 },
  llmModels: [
    {
      slug: "claude-sonnet-5.5",
      name: "Claude Sonnet 5.5",
      vendorKey: "anthropic",
      vendorName: "Anthropic",
      intelligenceIndex: 55,
      medianTps: 151.2,
    },
  ],
  llmOffers: [
    {
      id: "llm-sonnet-direct",
      modelSlug: "claude-sonnet-5.5",
      providerId: "anthropic",
      providerName: "Anthropic Direct",
      channel: "direct_api",
      tierLabel: "Official Direct API",
      inputPer1M: 2,
      outputPer1M: 10,
      cacheReadPer1M: 0.1,
      batchInputPer1M: 1,
      batchOutputPer1M: 5,
      topUpFeePct: 0,
      offerUrl: "https://www.anthropic.com/pricing",
    },
    {
      id: "llm-sonnet-openrouter",
      modelSlug: "claude-sonnet-5.5",
      providerId: "openrouter",
      providerName: "OpenRouter",
      channel: "aggregator",
      tierLabel: "Unified Router (+5.5% top-up)",
      inputPer1M: 2,
      outputPer1M: 10,
      cacheReadPer1M: 0.1,
      batchInputPer1M: 1,
      batchOutputPer1M: 5,
      topUpFeePct: 5.5,
      offerUrl: "https://openrouter.ai/anthropic/claude-sonnet-5.5",
    },
  ],
  creditRoutes: [
    {
      id: "cp-claude-pro",
      modelSlug: "claude-sonnet-5.5",
      modality: "llm",
      providerId: "claude",
      providerName: "Claude Web / Code",
      planName: "Claude Pro ($20/mo)",
      monthlyPriceUsd: 20,
      annualMonthlyPriceUsd: 17,
      creditsPerMonth: 900,
      creditsPerUnit: 1,
      unitKind: "turn",
      rollingCaps: "5h rolling session + weekly caps",
      poolValueUsd: "$undefined",
      sourceUrl: "https://www.anthropic.com/pricing",
    },
  ],
});

const FIXTURE_SEEDANCE_HTML = wrapRscHtml({
  fxDate: "2026-12-15",
  fxRates: { USD: 1, EUR: 0.93 },
  aigcModels: [
    {
      slug: "seedance-2-5",
      name: "ByteDance Seedance 2.5",
      shortName: "Seedance 2.5",
      vendorKey: "bytedance",
      vendorName: "ByteDance",
      modality: "video",
      arenaElo: 1154,
      werPct: "$undefined",
    },
  ],
  aigcOffers: [
    {
      id: "aigc-atlas",
      modelSlug: "seedance-2-5",
      providerId: "atlascloud",
      providerName: "AtlasCloud AI",
      channel: "aggregator",
      modality: "video",
      tierLabel: "AtlasCloud API",
      unitPriceUsd: 0.125,
      unitLabel: "s",
      resolutionRates: "$undefined",
      offerUrl: "https://www.atlascloud.ai",
    },
  ],
  creditRoutes: [],
});

const FIXTURE_CLAUDE_PRICING_HTML = wrapRscHtml({
  fxDate: "2026-12-15",
  fxRates: { USD: 1, EUR: 0.93 },
  subTools: [
    {
      slug: "claude",
      name: "Claude",
      shortName: "Claude",
      category: "llm",
      startingSubUsd: 20,
      tiers: [],
      subVsApiSpec: {
        planName: "Claude Pro",
        planMonthlyUsd: 20,
        apiModelSlug: "claude-sonnet-5.5",
        apiKind: "llm",
        tokensInPerTurn: 10000,
        tokensOutPerTurn: 1000,
      },
    },
  ],
  tiers: [
    { name: "Free", monthlyUsd: 0, allowance: "Capped daily messages" },
    { name: "Claude Pro", monthlyUsd: 20, allowance: "5x usage" },
    { name: "Claude Max", monthlyUsd: 100, allowance: "5x Pro" },
  ],
  llmModels: [
    { slug: "claude-sonnet-5.5", name: "Claude Sonnet 5.5", vendorKey: "anthropic", vendorName: "Anthropic" },
  ],
  llmOffers: [
    {
      id: "llm-sonnet-direct",
      modelSlug: "claude-sonnet-5.5",
      providerId: "anthropic",
      providerName: "Anthropic Direct",
      channel: "direct_api",
      tierLabel: "Official Direct API",
      inputPer1M: 2,
      outputPer1M: 10,
      cacheReadPer1M: 0.1,
      topUpFeePct: 0,
    },
  ],
  creditRoutes: [],
});

function createMockClient(): AIPriceChartClient {
  const fetchImpl: typeof fetch = async (input) => {
    const url = String(input);
    if (url.endsWith("/llms.txt")) {
      return new Response(FIXTURE_LLMS_TXT, { status: 200 });
    }
    if (url.endsWith("/models/claude-sonnet-5.5")) {
      return new Response(FIXTURE_SONNET_HTML, { status: 200 });
    }
    if (url.endsWith("/models/seedance-2-5")) {
      return new Response(FIXTURE_SEEDANCE_HTML, { status: 200 });
    }
    if (url.endsWith("/pricing/claude")) {
      return new Response(FIXTURE_CLAUDE_PRICING_HTML, { status: 200 });
    }
    return new Response("Not Found", { status: 404 });
  };
  return new AIPriceChartClient({ baseUrl: "https://aipricechart.com", fetchImpl });
}

describe("aipricechart-mcp offline unit tests", () => {
  it("sanitizes Next.js RSC $undefined sentinels and parses llms.txt index", () => {
    const cleaned = cleanRscValue({ a: "$undefined", b: [1, "$undefined", { c: "$undefined" }] });
    assert.deepEqual(cleaned, { a: null, b: [1, null, { c: null }] });

    const idx = parseLlmsTxtIndex(FIXTURE_LLMS_TXT);
    assert.equal(idx.updatedAt, "2026-12-15");
    assert.equal(idx.models.length, 3);
    assert.equal(idx.tools.length, 2);
    assert.equal(idx.comparisons.length, 1);
    assert.equal(idx.providers.length, 1);
  });

  it("normalizes LLM blended cost with cache hit, OpenRouter +5.5% fee, and batch mode", () => {
    const direct = normalizeLlmOffer(
      {
        id: "d",
        modelSlug: "claude-sonnet-5.5",
        providerId: "anthropic",
        providerName: "Anthropic",
        channel: "direct_api",
        tierLabel: "Direct",
        inputPer1M: 2,
        outputPer1M: 10,
        cacheReadPer1M: 0.1,
        batchInputPer1M: 1,
        batchOutputPer1M: 5,
        topUpFeePct: 0,
      },
      { workloadRatio: "3:1", cacheHitPct: 40, batchMode: false },
      "USD",
      1
    );
    // 3:1 uncached = 0.75*2 + 0.25*10 = 4.000
    // 40% cache hit = 0.75*(0.6*2 + 0.4*0.1) + 0.25*10 = 0.75*1.24 + 2.5 = 3.430
    assert.equal(direct.uncachedBlendedPer1MUsd, 4);
    assert.equal(direct.effectiveBlendedPer1MUsd, 3.43);

    const openrouter = normalizeLlmOffer(
      {
        id: "or",
        modelSlug: "claude-sonnet-5.5",
        providerId: "openrouter",
        providerName: "OpenRouter",
        channel: "aggregator",
        tierLabel: "OpenRouter",
        inputPer1M: 2,
        outputPer1M: 10,
        cacheReadPer1M: 0.1,
        topUpFeePct: 5.5,
      },
      { workloadRatio: "3:1", cacheHitPct: 40, batchMode: false },
      "USD",
      1
    );
    assert.equal(openrouter.effectiveBlendedPer1MUsd, 3.6187);
  });

  it("compares LLM routes, ranks Direct API ahead of OpenRouter +5.5%, and converts FX", async () => {
    const client = createMockClient();
    const res = await handleCompareAiModelPricing(client, {
      model: "Claude Sonnet 5.5",
      workload_ratio: "3:1",
      cache_hit_pct: 40,
      currency: "EUR",
    });
    assert.equal(res.found, true);
    assert.equal(res.modality, "llm");
    assert.equal(res.cheapestApiRoute?.providerId, "anthropic");
    assert.equal(res.apiRoutes.length, 2);
    assert.equal(res.creditPlans.length, 1);
    assert.equal(res.creditPlans[0].poolValueUsd, null);
    assert.equal(res.citationUrl, "https://aipricechart.com/models/claude-sonnet-5.5");
  });

  it("compares AIGC video model pricing cleanly", async () => {
    const client = createMockClient();
    const res = await handleCompareAiModelPricing(client, { model: "seedance 2 5" });
    assert.equal(res.found, true);
    assert.equal(res.modality, "video");
    assert.equal(res.apiRoutes.length, 1);
    assert.equal(res.citationUrl, "https://aipricechart.com/models/seedance-2-5");
  });

  it("computes flat-rate subscription vs. API break-even accurately", async () => {
    const client = createMockClient();
    // 10k in @ 40% cache hit -> 6k*$2 + 4k*$0.1 = $0.0124; 1k out -> $0.010; total = $0.0224/turn
    // At 1500 turns/mo -> $33.60 API vs $20 Pro => flat_subscription_wins (break-even = 893 turns)
    const heavy = await handleCompareSubscriptionVsApi(client, {
      tool: "claude",
      monthly_turns: 1500,
      input_tokens_per_turn: 10000,
      output_tokens_per_turn: 1000,
      cache_hit_pct: 40,
    });
    assert.equal(heavy.found, true);
    assert.equal(heavy.citationUrl, "https://aipricechart.com/pricing/claude");
    const proEval = heavy.breakEvenAnalysis?.find((e) => e.planName === "Claude Pro");
    assert.ok(proEval);
    assert.equal(proEval.apiMonthlyUsd, 33.6);
    assert.equal(proEval.breakEvenTurnsPerMonth, 893);
    assert.equal(proEval.verdict, "flat_subscription_wins");

    // At 300 turns/mo -> $6.72 API vs $20 Pro => pay_as_you_go_api_wins
    const light = await handleCompareSubscriptionVsApi(client, {
      tool: "claude",
      monthly_turns: 300,
      input_tokens_per_turn: 10000,
      output_tokens_per_turn: 1000,
      cache_hit_pct: 40,
    });
    const proLight = light.breakEvenAnalysis?.find((e) => e.planName === "Claude Pro");
    assert.equal(proLight?.verdict, "pay_as_you_go_api_wins");
  });

  it("lists catalog entries and handles unknown models gracefully", async () => {
    const client = createMockClient();
    const list = await handleListAiModelsAndTools(client, { category: "models", query: "claude" });
    assert.equal(list.models?.length, 1);

    const missing = await handleCompareAiModelPricing(client, { model: "nonexistent-model-999" });
    assert.equal(missing.found, false);

    // Ensure HTML parsers directly validate missing payloads
    assert.throws(() => parseModelPageHtml("bad", "<html>empty</html>"));
    assert.throws(() => parseToolPricingHtml("bad", "<html>empty</html>"));
  });
});
