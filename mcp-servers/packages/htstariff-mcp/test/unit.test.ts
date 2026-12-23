import test from "node:test";
import assert from "node:assert/strict";
import { calculateEuSmallParcelDuty, calculateMpfHmf, calculateUsLandedCost } from "../src/tariff.js";

test("calculateMpfHmf applies CBP FY2027 floor, ad valorem, cap, and ocean-only HMF", () => {
  const low = calculateMpfHmf({ customsValueUsd: 5000, transportMode: "ocean", entryType: "formal" });
  assert.equal(low.mpfUsd, 34.58);
  assert.equal(low.hmfUsd, 6.25);

  const air = calculateMpfHmf({ customsValueUsd: 50000, transportMode: "air", entryType: "formal" });
  assert.equal(air.mpfUsd, 173.2);
  assert.equal(air.hmfUsd, 0);

  const capped = calculateMpfHmf({ customsValueUsd: 300000, transportMode: "ocean", entryType: "formal" });
  assert.equal(capped.mpfUsd, 670.86);
  assert.equal(capped.hmfUsd, 375);
});

test("calculateUsLandedCost aggregates MFN, additional tariff, freight, MPF, and HMF", () => {
  const res = calculateUsLandedCost({
    customsValueUsd: 20000,
    freightUsd: 1500,
    insuranceUsd: 100,
    mfnDutyPct: 5,
    additionalTariffPct: 25,
    transportMode: "ocean",
    units: 1000,
  });
  assert.equal(res.totalDutyUsd, 6000);
  assert.equal(res.mpfUsd, 69.28);
  assert.equal(res.hmfUsd, 25);
  assert.equal(res.totalLandedCostUsd, 27694.28);
  assert.equal(res.landedCostPerUnitUsd, 27.69);
});

test("calculateEuSmallParcelDuty computes €3/item flat duty and German 19% VAT", () => {
  const res = calculateEuSmallParcelDuty({
    parcelValueEur: 50,
    shippingEur: 10,
    itemCount: 2,
    countryCode: "DE",
  });
  assert.equal(res.totalFlatDutyEur, 6);
  // VAT base = 50 + 10 + 6 = 66; 19% = 12.54; total = 78.54
  assert.equal(res.iossVatEur, 12.54);
  assert.equal(res.totalLandedEur, 78.54);
});
