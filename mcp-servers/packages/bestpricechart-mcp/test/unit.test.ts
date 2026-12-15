import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { BestPriceChartClient, type SearchIndexResponse } from "../src/client.js";
import { analyzeListingTitleTrap, evaluateListingPrice } from "../src/trap.js";
import {
  handleCheckListingTrap,
  handleGetCategoryPriceBand,
  handleSearchFairPrice,
} from "../src/tools.js";

const FIXTURE_INDEX: SearchIndexResponse = {
  updatedAt: "2026-12-15",
  total: 4,
  items: [
    {
      slug: "meta-quest-3",
      name: "Meta Quest 3",
      sectorKey: "electronics",
      sectorName: "Consumer Electronics",
      categoryName: "VR Headsets",
      demandRank: 4,
      fairLow: 305,
      median: 396,
      fairHigh: 467,
      minMain: 250,
      maxMain: 620,
      trapMinPrice: 35,
      mainCount: 14,
      mainOnlyCount: 1,
      accessoryCount: 3,
      trapCount: 3,
      sampleCount: 18,
      sampleSufficient: true,
      minSampleThreshold: 10,
      composition: { complete: 14, hostOnly: 1, accessory: 3 },
      spreadRatio: 0.41,
      heroImage: null,
      peakMonths: ["Nov", "Dec"],
      isReplacementPart: false,
      hasPreOwnedMarket: true,
      usedOfferCount: 12,
      usedMedianPrice: 380,
    },
    {
      slug: "apple-iphone-12",
      name: "Apple iPhone 12",
      sectorKey: "electronics",
      sectorName: "Consumer Electronics",
      categoryName: "Smartphones",
      demandRank: 2,
      fairLow: 162.98,
      median: 240,
      fairHigh: 308.46,
      minMain: 110,
      maxMain: 432.99,
      trapMinPrice: null,
      mainCount: 80,
      mainOnlyCount: 0,
      accessoryCount: 0,
      trapCount: 0,
      sampleCount: 80,
      sampleSufficient: true,
      minSampleThreshold: 10,
      composition: { complete: 80, hostOnly: 0, accessory: 0 },
      spreadRatio: 0.61,
      heroImage: null,
      peakMonths: ["Sep", "Oct"],
      isReplacementPart: false,
      hasPreOwnedMarket: true,
      usedOfferCount: 80,
      usedMedianPrice: 240,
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
      mainOnlyCount: 0,
      accessoryCount: 4,
      trapCount: 4,
      sampleCount: 7,
      sampleSufficient: false,
      minSampleThreshold: 10,
      composition: { complete: 3, hostOnly: 0, accessory: 4 },
      spreadRatio: 0,
      heroImage: null,
      peakMonths: ["Mar"],
      isReplacementPart: false,
      hasPreOwnedMarket: true,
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
      mainOnlyCount: 0,
      accessoryCount: 2,
      trapCount: 2,
      sampleCount: 14,
      sampleSufficient: true,
      minSampleThreshold: 10,
      composition: { complete: 12, hostOnly: 0, accessory: 2 },
      spreadRatio: 0.41,
      heroImage: null,
      peakMonths: ["Nov"],
      isReplacementPart: false,
      hasPreOwnedMarket: true,
      usedOfferCount: 12,
      usedMedianPrice: 1450,
    },
  ],
};

function makeFixtureClient(): BestPriceChartClient {
  const mockFetch: typeof fetch = async (input) => {
    const url = String(input);
    if (url.endsWith("/api/search-index")) {
      return new Response(JSON.stringify(FIXTURE_INDEX), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }
    if (url.includes("/api/market-offers?slug=apple-iphone-12")) {
      return new Response(
        JSON.stringify({
          market: {
            slug: "apple-iphone-12",
            name: "Apple iPhone 12",
            sectorName: "Consumer Electronics",
            fairLow: 162.98,
            median: 240,
            fairHigh: 308.46,
            mainCount: 80,
          },
          offers: [
            {
              offerId: "ebay:1",
              marketSlug: "apple-iphone-12",
              marketName: "Apple iPhone 12",
              title: "Apple iPhone 12 64GB Unlocked Good",
              price: 155,
              condition: "Refurbished",
              sourceName: "eBay",
              clickUrl: "https://www.ebay.com/itm/1",
              imageUrl: null,
              fairLow: 162.98,
              fairHigh: 308.46,
              median: 240,
              belowBandPct: 4.9,
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }
    return new Response(JSON.stringify({ error: "not_found" }), { status: 404 });
  };

  return new BestPriceChartClient({
    baseUrl: "https://bestpricechart.com",
    fetchImpl: mockFetch,
  });
}

describe("analyzeListingTitleTrap", () => {
  it("flags empty box, battery only, replacement filter, and for-parts traps", () => {
    const box = analyzeListingTitleTrap("Meta Quest 3 128GB Original Box Only - No Headset Included");
    assert.equal(box.isTrapLikely, true);
    assert.equal(box.severity, "high");
    assert.ok(box.signals.some((s) => s.category === "empty_box"));

    const filter = analyzeListingTitleTrap("Replacement Filter Pack for Dyson V15 Vacuum");
    assert.equal(filter.isTrapLikely, true);
    assert.equal(filter.severity, "high");
    assert.ok(filter.signals.some((s) => s.category === "replacement_part"));

    const battery = analyzeListingTitleTrap("DeWalt 20V Drill Battery Only 5.0Ah");
    assert.equal(battery.isTrapLikely, true);
    assert.ok(battery.signals.some((s) => s.category === "battery_or_charger"));

    const broken = analyzeListingTitleTrap("Apple iPhone 12 128GB For Parts or Not Working");
    assert.equal(broken.isTrapLikely, true);
    assert.ok(broken.signals.some((s) => s.category === "for_parts"));
  });

  it("does not false-positive on clean DSLR body only or normal complete listings", () => {
    const dslr = analyzeListingTitleTrap("Nikon D850 45.7MP Digital SLR Camera Body Only - Clean");
    assert.equal(dslr.isTrapLikely, false);
    assert.equal(dslr.severity, "none");

    const clean = analyzeListingTitleTrap("Apple iPhone 12 128GB Unlocked Smartphone - Good Condition");
    assert.equal(clean.isTrapLikely, false);
  });
});

describe("MCP tool handlers (fixture-backed)", () => {
  it("search_fair_price returns real bands and never fabricates bands for thin markets", async () => {
    const client = makeFixtureClient();
    const res = await handleSearchFairPrice(client, { query: "iPhone 12", include_offers: true });
    assert.equal(res.matches.length, 1);
    assert.equal(res.matches[0].slug, "apple-iphone-12");
    assert.deepEqual(res.matches[0].fairBandUsd, { low: 162.98, median: 240, high: 308.46 });
    assert.equal(res.matches[0].citationUrl, "https://bestpricechart.com/prices/apple-iphone-12");
    assert.equal(res.matches[0].topVerifiedOffers?.length, 1);

    const thin = await handleSearchFairPrice(client, { query: "Fluval FX6" });
    assert.equal(thin.matches.length, 1);
    assert.equal(thin.matches[0].sampleSufficient, false);
    assert.equal(thin.matches[0].fairBandUsd, null);
  });

  it("check_listing_trap classifies trap, suspicious low, fair, and overpriced accurately", async () => {
    const client = makeFixtureClient();

    const trap = await handleCheckListingTrap(client, {
      title: "Meta Quest 3 Carrying Case Only Hard Shell Travel Bag",
      listed_price_usd: 25,
    });
    assert.equal(trap.evaluation.priceVerdict, "TRAP_WARNING");
    assert.equal(trap.matchedMarket?.slug, "meta-quest-3");

    const suspicious = await handleCheckListingTrap(client, {
      title: "Meta Quest 3 128GB VR Headset",
      listed_price_usd: 38,
    });
    assert.equal(suspicious.evaluation.priceVerdict, "SUSPICIOUS_LOW");
    assert.equal(suspicious.evaluation.priceTriggeredSuspiciousLow, true);

    const overpriced = await handleCheckListingTrap(client, {
      title: "Meta Quest 3 128GB Complete VR Headset",
      listed_price_usd: 540,
      shipping_usd: 20,
    });
    assert.equal(overpriced.evaluation.priceVerdict, "OVERPRICED");
    assert.equal(overpriced.evaluation.landedPriceUsd, 560);
    assert.equal(overpriced.evaluation.deltaFromBandUsd, 93);

    const insufficient = await handleCheckListingTrap(client, {
      title: "Fluval FX6 Canister Filter Complete",
      listed_price_usd: 310,
    });
    assert.equal(insufficient.evaluation.priceVerdict, "INSUFFICIENT_SAMPLE");
  });

  it("get_category_price_band computes true sector statistics and handles unknown sectors gracefully", async () => {
    const client = makeFixtureClient();
    const res = await handleGetCategoryPriceBand(client, { category: "electronics" });
    assert.equal(res.matchedBy, "sector");
    assert.equal(res.totalMarkets, 3);
    assert.equal(res.sufficientMarkets, 3);
    assert.equal(res.categoryBandUsd?.medianOfMedians, 396);
    assert.equal(res.citationUrl, "https://bestpricechart.com/categories/electronics");

    const missing = await handleGetCategoryPriceBand(client, { category: "nonexistent-sector-xyz" });
    assert.equal(missing.matchedBy, "none");
    assert.equal(missing.categoryBandUsd, null);
    assert.ok((missing.availableSectors?.length ?? 0) >= 2);
  });

  it("evaluateListingPrice returns NO_MARKET_MATCH when market is null and title is clean", () => {
    const ev = evaluateListingPrice({
      market: null,
      titleTrap: analyzeListingTitleTrap("Custom Handcrafted Oak Bookshelf"),
      listedPriceUsd: 250,
    });
    assert.equal(ev.priceVerdict, "NO_MARKET_MATCH");
    assert.equal(ev.deltaFromMedianUsd, null);
  });
});
