import type {
  CurrencyCode,
  LlmOffer,
  CreditPlanRoute,
  SubscriptionTier,
} from "./client.js";

export type WorkloadRatioPreset = "3:1" | "10:1" | "1:1";

export interface BlendedTokenOptions {
  workloadRatio?: WorkloadRatioPreset;
  cacheHitPct?: number;
  batchMode?: boolean;
  regionalPinningPct?: number;
}

export interface NormalizedLlmRoute {
  providerId: string;
  providerName: string;
  channel: string;
  tierLabel: string;
  inputPer1MUsd: number;
  outputPer1MUsd: number;
  cacheReadPer1MUsd: number | null;
  topUpFeePct: number;
  usedBatchRate: boolean;
  uncachedBlendedPer1MUsd: number;
  effectiveBlendedPer1MUsd: number;
  effectiveBlendedDisplay: number;
  currency: CurrencyCode;
  offerUrl: string | null;
}

export interface NormalizedCreditPlan {
  providerId: string;
  providerName: string;
  planName: string;
  monthlyPriceUsd: number;
  monthlyPriceDisplay: number;
  annualMonthlyPriceUsd: number | null;
  creditsPerMonth: number | null;
  creditsPerUnit: number | null;
  unitKind: string | null;
  poolValueUsd: number | null;
  effectiveCostPerUnitUsd: number | null;
  rollingCaps: string | null;
  sourceUrl: string | null;
}

export function roundMoney(val: number, decimals = 4): number {
  const factor = Math.pow(10, decimals);
  return Math.round(val * factor) / factor;
}

export function getFxRate(
  fxRates: Partial<Record<CurrencyCode, number>>,
  currency: CurrencyCode
): number {
  if (currency === "USD") return 1;
  const r = fxRates[currency];
  return typeof r === "number" && Number.isFinite(r) && r > 0 ? r : 1;
}

export function workloadShares(preset: WorkloadRatioPreset = "3:1"): {
  inShare: number;
  outShare: number;
} {
  switch (preset) {
    case "10:1":
      return { inShare: 10 / 11, outShare: 1 / 11 };
    case "1:1":
      return { inShare: 0.5, outShare: 0.5 };
    case "3:1":
    default:
      return { inShare: 0.75, outShare: 0.25 };
  }
}

export function normalizeLlmOffer(
  offer: LlmOffer,
  opts: BlendedTokenOptions,
  currency: CurrencyCode,
  fxRate: number
): NormalizedLlmRoute {
  const { inShare, outShare } = workloadShares(opts.workloadRatio ?? "3:1");
  const cacheHit = Math.min(1, Math.max(0, (opts.cacheHitPct ?? 40) / 100));
  const useBatch =
    Boolean(opts.batchMode) &&
    typeof offer.batchInputPer1M === "number" &&
    typeof offer.batchOutputPer1M === "number";

  const inp = useBatch ? (offer.batchInputPer1M as number) : offer.inputPer1M;
  const out = useBatch ? (offer.batchOutputPer1M as number) : offer.outputPer1M;
  const cacheRead =
    typeof offer.cacheReadPer1M === "number" && Number.isFinite(offer.cacheReadPer1M)
      ? useBatch
        ? Math.min(inp, offer.cacheReadPer1M)
        : offer.cacheReadPer1M
      : null;

  const topUpFeePct =
    typeof offer.topUpFeePct === "number" && Number.isFinite(offer.topUpFeePct)
      ? offer.topUpFeePct
      : 0;
  const regionalPinningPct =
    typeof opts.regionalPinningPct === "number" && Number.isFinite(opts.regionalPinningPct)
      ? Math.max(0, opts.regionalPinningPct)
      : 0;

  const feeMult = (1 + topUpFeePct / 100) * (1 + regionalPinningPct / 100);

  const uncachedBlended = (inp * inShare + out * outShare) * feeMult;
  const effectiveInput =
    cacheRead !== null ? inp * (1 - cacheHit) + cacheRead * cacheHit : inp;
  const effectiveBlended = (effectiveInput * inShare + out * outShare) * feeMult;

  return {
    providerId: offer.providerId,
    providerName: offer.providerName,
    channel: offer.channel,
    tierLabel: offer.tierLabel,
    inputPer1MUsd: roundMoney(inp, 4),
    outputPer1MUsd: roundMoney(out, 4),
    cacheReadPer1MUsd: cacheRead !== null ? roundMoney(cacheRead, 4) : null,
    topUpFeePct,
    usedBatchRate: useBatch,
    uncachedBlendedPer1MUsd: roundMoney(uncachedBlended, 4),
    effectiveBlendedPer1MUsd: roundMoney(effectiveBlended, 4),
    effectiveBlendedDisplay: roundMoney(effectiveBlended * fxRate, currency === "JPY" || currency === "KRW" ? 1 : 4),
    currency,
    offerUrl: offer.offerUrl ?? null,
  };
}

export function normalizeCreditPlan(
  route: CreditPlanRoute,
  currency: CurrencyCode,
  fxRate: number
): NormalizedCreditPlan {
  let effectivePerUnit: number | null = null;
  if (
    typeof route.creditsPerMonth === "number" &&
    route.creditsPerMonth > 0 &&
    typeof route.creditsPerUnit === "number" &&
    route.creditsPerUnit > 0
  ) {
    const unitsPerMonth = route.creditsPerMonth / route.creditsPerUnit;
    if (unitsPerMonth > 0) {
      effectivePerUnit = roundMoney(route.monthlyPriceUsd / unitsPerMonth, 6);
    }
  }
  return {
    providerId: route.providerId,
    providerName: route.providerName,
    planName: route.planName,
    monthlyPriceUsd: roundMoney(route.monthlyPriceUsd, 2),
    monthlyPriceDisplay: roundMoney(
      route.monthlyPriceUsd * fxRate,
      currency === "JPY" || currency === "KRW" ? 0 : 2
    ),
    annualMonthlyPriceUsd:
      typeof route.annualMonthlyPriceUsd === "number"
        ? roundMoney(route.annualMonthlyPriceUsd, 2)
        : null,
    creditsPerMonth: route.creditsPerMonth ?? null,
    creditsPerUnit: route.creditsPerUnit ?? null,
    unitKind: route.unitKind ?? null,
    poolValueUsd: route.poolValueUsd ?? null,
    effectiveCostPerUnitUsd: effectivePerUnit,
    rollingCaps: route.rollingCaps ?? null,
    sourceUrl: route.sourceUrl ?? null,
  };
}

export interface ApiVsSubEvaluation {
  planName: string;
  planMonthlyUsd: number;
  planMonthlyDisplay: number;
  apiPerTurnUsd: number;
  apiMonthlyUsd: number;
  apiMonthlyDisplay: number;
  breakEvenTurnsPerMonth: number | null;
  monthlyDeltaUsd: number;
  verdict: "flat_subscription_wins" | "pay_as_you_go_api_wins" | "tie";
  allowance: string | null;
}

export function computeApiPerTurnUsd(
  offer: LlmOffer,
  inputTokensPerTurn: number,
  outputTokensPerTurn: number,
  cacheHitPct: number
): number {
  const hit = Math.min(1, Math.max(0, cacheHitPct / 100));
  const cacheRead =
    typeof offer.cacheReadPer1M === "number" && Number.isFinite(offer.cacheReadPer1M)
      ? offer.cacheReadPer1M
      : offer.inputPer1M;
  const effInPer1M = offer.inputPer1M * (1 - hit) + cacheRead * hit;
  const feeMult = 1 + ((offer.topUpFeePct ?? 0) / 100);
  const raw =
    (inputTokensPerTurn / 1_000_000) * effInPer1M +
    (outputTokensPerTurn / 1_000_000) * offer.outputPer1M;
  return raw * feeMult;
}

export function evaluateTiersAgainstApi(
  tiers: SubscriptionTier[],
  offer: LlmOffer,
  monthlyTurns: number,
  inputTokensPerTurn: number,
  outputTokensPerTurn: number,
  cacheHitPct: number,
  currency: CurrencyCode,
  fxRate: number
): ApiVsSubEvaluation[] {
  const apiPerTurn = computeApiPerTurnUsd(offer, inputTokensPerTurn, outputTokensPerTurn, cacheHitPct);
  const apiMonthly = apiPerTurn * monthlyTurns;
  const moneyDecimals = currency === "JPY" || currency === "KRW" ? 0 : 2;

  return tiers
    .filter((t) => typeof t.monthlyUsd === "number" && t.monthlyUsd > 0)
    .map((tier) => {
      const breakEven = apiPerTurn > 0 ? Math.ceil(tier.monthlyUsd / apiPerTurn) : null;
      const delta = roundMoney(apiMonthly - tier.monthlyUsd, 2);
      const verdict: ApiVsSubEvaluation["verdict"] =
        Math.abs(delta) < 0.01
          ? "tie"
          : delta > 0
          ? "flat_subscription_wins"
          : "pay_as_you_go_api_wins";
      return {
        planName: tier.name,
        planMonthlyUsd: roundMoney(tier.monthlyUsd, 2),
        planMonthlyDisplay: roundMoney(tier.monthlyUsd * fxRate, moneyDecimals),
        apiPerTurnUsd: roundMoney(apiPerTurn, 5),
        apiMonthlyUsd: roundMoney(apiMonthly, 2),
        apiMonthlyDisplay: roundMoney(apiMonthly * fxRate, moneyDecimals),
        breakEvenTurnsPerMonth: breakEven,
        monthlyDeltaUsd: delta,
        verdict,
        allowance: tier.allowance ?? null,
      };
    });
}
