import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildOffersUrl, detectTitleTrapFlags, evaluateListing } from "../src/evaluator.js";
import type { ParsedListing, SearchIndexPayload } from "../src/types.js";

const INDEX_FIXTURE: SearchIndexPayload = {
  updatedAt: "2026-12-15",
  total: 3,
  items: [
    {
      slug: "meta-quest-3",
      name: "Meta Quest 3",
      sectorKey: "electronics",
      sectorName: "Consumer Electronics",
      categoryName: "VR Gaming Hardware & Accessories",
      demandRank: 4,
      fairLow: 304.73,
      median: 396.22,
      fairHigh: 466.5,
      minMain: 150,
      maxMain: 599.99,
      trapMinPrice: 56.97,
      mainCount: 14,
      trapCount: 6,
      sampleSufficient: true,
      minSampleThreshold: 10,
      isReplacementPart: false,
      usedOfferCount: 11,
      usedMedianPrice: 392.47,
    },
    {
      slug: "fluval-fx6",
      name: "Fluval FX6",
      sectorKey: "baby-pets",
      sectorName: "Baby Gear & Pet Supplies",
      categoryName: "Aquarium Filters & Pumps",
      demandRank: 3,
      fairLow: null,
      median: null,
      fairHigh: null,
      minMain: 280,
      maxMain: 360,
      trapMinPrice: 18,
      mainCount: 3,
      trapCount: 4,
      sampleSufficient: false,
      minSampleThreshold: 10,
      isReplacementPart: false,
      usedOfferCount: 3,
      usedMedianPrice: 310,
    },
    {
      slug: "nikon-d850",
      name: "Nikon D850",
      sectorKey: "electronics",
      sectorName: "Consumer Electronics",
      categoryName: "Mirrorless & DSLR Cameras",
      demandRank: 20,
      fairLow: 1150,
      median: 1450,
      fairHigh: 1750,
      minMain: 980,
      maxMain: 2200,
      trapMinPrice: 45,
      mainCount: 12,
      trapCount: 2,
      sampleSufficient: true,
      minSampleThreshold: 10,
      isReplacementPart: false,
      usedOfferCount: 12,
      usedMedianPrice: 1450,
    },
  ],
};

function listing(overrides: Partial<ParsedListing>): ParsedListing {
  return {
    marketplace: "ebay",
    url: "https://www.ebay.com/itm/123456789012",
    itemId: "123456789012",
    title: "Meta Quest 3 128GB Complete VR Headset",
    listedPriceUsd: 390,
    shippingUsd: 0,
    currency: "USD",
    isUsd: true,
    condition: "used",
    rawPriceText: "$390.00",
    ...overrides,
  };
}

describe("detectTitleTrapFlags", () => {
  it("flags box only, battery only, replacement filter, and case only traps", () => {
    assert.ok(
      detectTitleTrapFlags("Meta Quest 3 128GB Empty Box Only - Original Packaging").some(
        (f) => f.category === "empty_box" && f.severity === "high"
      )
    );
    assert.ok(
      detectTitleTrapFlags("Fluval FX6 Replacement Filter Foam Pad 6-Pack").some(
        (f) => f.category === "replacement_part" && f.severity === "high"
      )
    );
    assert.ok(
      detectTitleTrapFlags("Hard Carrying Case for Meta Quest 3 Travel Shell").some(
        (f) => f.category === "case_or_cover" && f.severity === "high"
      )
    );
    assert.ok(
      detectTitleTrapFlags("DeWalt 20V Cordless Drill Battery Only 5Ah").some(
        (f) => f.category === "battery_or_charger" && f.severity === "high"
      )
    );
  });

  it("allows valid DSLR camera Body Only listings", () => {
    const flags = detectTitleTrapFlags("Nikon D850 45.7MP Digital SLR Camera Body Only");
    assert.equal(flags.length, 0);
  });
});

describe("evaluateListing", () => {
  it("classifies FAIR, BELOW_BAND, OVERPRICED, and TRAP_WARNING with canonical UTM URL", () => {
    const fair = evaluateListing(listing({ listedPriceUsd: 380, shippingUsd: 10 }), INDEX_FIXTURE);
    assert.equal(fair.status, "FAIR");
    assert.equal(fair.landedPriceUsd, 390);
    assert.equal(
      fair.offersUrl,
      "https://bestpricechart.com/prices/meta-quest-3?utm_source=chrome_ext&utm_medium=extension"
    );

    const below = evaluateListing(listing({ listedPriceUsd: 260, shippingUsd: 0 }), INDEX_FIXTURE);
    assert.equal(below.status, "BELOW_BAND");
    assert.ok((below.deltaFromBandUsd ?? 0) < 0);

    const over = evaluateListing(listing({ listedPriceUsd: 520, shippingUsd: 25 }), INDEX_FIXTURE);
    assert.equal(over.status, "OVERPRICED");
    assert.equal(over.landedPriceUsd, 545);
    assert.ok((over.deltaFromBandUsd ?? 0) > 70);

    const titleTrap = evaluateListing(
      listing({
        title: "Meta Quest 3 Original Box Only - No Headset Included",
        listedPriceUsd: 35,
      }),
      INDEX_FIXTURE
    );
    assert.equal(titleTrap.status, "TRAP_WARNING");
    assert.ok(titleTrap.trapFlags.some((f) => f.category === "empty_box"));

    const priceFloorTrap = evaluateListing(
      listing({
        title: "Meta Quest 3 VR Headset",
        listedPriceUsd: 49,
      }),
      INDEX_FIXTURE
    );
    assert.equal(priceFloorTrap.status, "TRAP_WARNING");
    assert.ok(priceFloorTrap.trapFlags.some((f) => f.category === "price_floor"));
  });

  it("never fabricates a price band on thin-sample markets, unmatched items, or non-USD listings", () => {
    const thin = evaluateListing(
      listing({ title: "Fluval FX6 High Performance Canister Filter", listedPriceUsd: 310 }),
      INDEX_FIXTURE
    );
    assert.equal(thin.status, "INSUFFICIENT_SAMPLE");
    assert.equal(thin.market?.fairLow, null);

    const unmatched = evaluateListing(
      listing({ title: "Vintage Hand-Blown Murano Glass Vase 1970s", listedPriceUsd: 145 }),
      INDEX_FIXTURE
    );
    assert.equal(unmatched.status, "NO_MATCH");
    assert.equal(unmatched.market, null);
    assert.equal(unmatched.offersUrl, buildOffersUrl(null));

    const eur = evaluateListing(
      listing({ listedPriceUsd: null, currency: "EUR", isUsd: false, rawPriceText: "€350.00" }),
      INDEX_FIXTURE
    );
    assert.equal(eur.status, "NON_USD_CURRENCY");
  });
});
