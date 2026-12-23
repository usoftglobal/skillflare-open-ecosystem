// Aligned with HTSTariff verified CBP FY2027 COBRA & EU 2026 Customs Reform schedules.
export const CBP_FY2027_MPF = {
  ratePct: 0.3464,
  minUsd: 34.58,
  maxUsd: 670.86,
  informalAutomatedUsd: 2.77,
  effectiveDate: "2026-10-01",
  source: "U.S. CBP FY2027 COBRA User Fee Adjustments (effective Oct 1, 2026)",
} as const;

export const HMF_RATE_PCT = 0.125; // 26 U.S.C. § 4461 (ocean cargo only, uncapped)

export const EU_VAT_RATES: Record<string, number> = {
  DE: 19,
  FR: 20,
  NL: 21,
  ES: 21,
  IT: 22,
  PL: 23,
  SE: 25,
};

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function calculateMpfHmf(input: {
  customsValueUsd: number;
  transportMode: "ocean" | "air" | "truck" | "rail";
  entryType?: "formal" | "informal";
}) {
  const value = Math.max(0, input.customsValueUsd);
  const entryType = input.entryType ?? (value > 2500 ? "formal" : "informal");

  let mpfUsd = 0;
  let mpfNote = "";
  if (entryType === "informal") {
    mpfUsd = CBP_FY2027_MPF.informalAutomatedUsd;
    mpfNote = "Informal automated entry flat MPF (CBP FY2027)";
  } else {
    const rawMpf = value * (CBP_FY2027_MPF.ratePct / 100);
    if (rawMpf < CBP_FY2027_MPF.minUsd) {
      mpfUsd = CBP_FY2027_MPF.minUsd;
      mpfNote = `Hit CBP FY2027 formal MPF floor ($${CBP_FY2027_MPF.minUsd})`;
    } else if (rawMpf > CBP_FY2027_MPF.maxUsd) {
      mpfUsd = CBP_FY2027_MPF.maxUsd;
      mpfNote = `Hit CBP FY2027 formal MPF cap ($${CBP_FY2027_MPF.maxUsd})`;
    } else {
      mpfUsd = round2(rawMpf);
      mpfNote = `Ad valorem formal MPF (${CBP_FY2027_MPF.ratePct}%)`;
    }
  }

  const hmfUsd = input.transportMode === "ocean" ? round2(value * (HMF_RATE_PCT / 100)) : 0;
  return {
    customsValueUsd: round2(value),
    entryType,
    transportMode: input.transportMode,
    mpfUsd,
    mpfNote,
    hmfUsd,
    hmfApplies: input.transportMode === "ocean",
    totalCustomsFeesUsd: round2(mpfUsd + hmfUsd),
    scheduleSource: CBP_FY2027_MPF.source,
    calculatorUrl: "https://htstariff.com/mpf-hmf",
  };
}

export function calculateUsLandedCost(input: {
  customsValueUsd: number;
  freightUsd?: number;
  insuranceUsd?: number;
  mfnDutyPct: number;
  additionalTariffPct?: number;
  transportMode: "ocean" | "air" | "truck" | "rail";
  entryType?: "formal" | "informal";
  units?: number;
}) {
  const value = Math.max(0, input.customsValueUsd);
  const freight = Math.max(0, input.freightUsd ?? 0);
  const insurance = Math.max(0, input.insuranceUsd ?? 0);
  const mfnPct = Math.max(0, input.mfnDutyPct);
  const addPct = Math.max(0, input.additionalTariffPct ?? 0);
  const totalDutyPct = round2(mfnPct + addPct);

  const mfnDutyUsd = round2(value * (mfnPct / 100));
  const additionalTariffUsd = round2(value * (addPct / 100));
  const totalDutyUsd = round2(mfnDutyUsd + additionalTariffUsd);

  const fees = calculateMpfHmf({
    customsValueUsd: value,
    transportMode: input.transportMode,
    entryType: input.entryType,
  });

  const totalLandedCostUsd = round2(value + freight + insurance + totalDutyUsd + fees.totalCustomsFeesUsd);
  const units = input.units && input.units > 0 ? Math.trunc(input.units) : null;
  const landedCostPerUnitUsd = units ? round2(totalLandedCostUsd / units) : null;
  const effectiveOverheadPct = value > 0 ? round2(((totalLandedCostUsd - value) / value) * 100) : 0;

  return {
    customsValueUsd: round2(value),
    freightUsd: round2(freight),
    insuranceUsd: round2(insurance),
    mfnDutyPct: mfnPct,
    additionalTariffPct: addPct,
    totalDutyPct,
    mfnDutyUsd,
    additionalTariffUsd,
    totalDutyUsd,
    mpfUsd: fees.mpfUsd,
    hmfUsd: fees.hmfUsd,
    totalLandedCostUsd,
    landedCostPerUnitUsd,
    effectiveOverheadPct,
    calculatorUrl: "https://htstariff.com/",
  };
}

export function calculateEuSmallParcelDuty(input: {
  parcelValueEur: number;
  shippingEur?: number;
  itemCount: number;
  countryCode?: string;
  vatRatePct?: number;
}) {
  const value = Math.max(0, input.parcelValueEur);
  const shipping = Math.max(0, input.shippingEur ?? 0);
  const items = Math.max(1, Math.trunc(input.itemCount));
  const cc = (input.countryCode || "DE").trim().toUpperCase();
  const vatPct = input.vatRatePct ?? EU_VAT_RATES[cc] ?? 21;
  const flatDutyEur = round2(items * 3.0); // EU July 1, 2026 temporary €3/item flat duty
  const vatBaseEur = round2(value + shipping + flatDutyEur);
  const iossVatEur = round2(vatBaseEur * (vatPct / 100));
  const totalLandedEur = round2(value + shipping + flatDutyEur + iossVatEur);

  return {
    countryCode: cc,
    parcelValueEur: round2(value),
    shippingEur: round2(shipping),
    itemCount: items,
    under150EurThreshold: value <= 150,
    euFlatDutyPerItemEur: 3.0,
    totalFlatDutyEur: flatDutyEur,
    vatRatePct: vatPct,
    iossVatEur,
    totalLandedEur,
    effectiveDate: "2026-07-01",
    calculatorUrl: "https://htstariff.com/eu-parcel-duty",
  };
}
