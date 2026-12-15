import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  TopUpChartClient,
  parseTopUpHtmlSnapshot,
  type TopUpLiveSnapshot,
} from "../src/client.js";
import {
  handleCompareGameTopupRates,
  handleFindCheapestTopupRegion,
} from "../src/tools.js";

const FIXTURE_SNAPSHOT: TopUpLiveSnapshot = {
  updatedAt: "2026-12-12",
  fxRates: {
    USD: 1,
    EUR: 0.92,
    GBP: 0.78,
    JPY: 160,
    CAD: 1.44,
    AUD: 1.54,
    SGD: 1.3,
  },
  platforms: [
    {
      slug: "official-store",
      name: "Official Store",
      shortName: "Official",
      safetyTier: "official-store",
      safetyLabel: "Official Store Benchmark",
      isOfficialBenchmark: true,
      uidOnlyGuaranteed: true,
      requiresAccountLogin: false,
      checkoutFees: {
        card: { percent: 0, fixedUsd: 0, supported: true },
        paypal: { percent: 0, fixedUsd: 0, supported: true },
        "apple-pay": { percent: 0, fixedUsd: 0, supported: true },
        "razer-gold": { percent: 0, fixedUsd: 0, supported: false },
      },
    },
    {
      slug: "lootbar",
      name: "LootBar",
      shortName: "LootBar",
      safetyTier: "verified-uid",
      safetyLabel: "Verified UID Direct",
      isOfficialBenchmark: false,
      uidOnlyGuaranteed: true,
      requiresAccountLogin: false,
      checkoutFees: {
        card: { percent: 2.5, fixedUsd: 0.3, supported: true },
        paypal: { percent: 3.4, fixedUsd: 0.3, supported: true },
        "apple-pay": { percent: 2.5, fixedUsd: 0.3, supported: true },
        "razer-gold": { percent: 0, fixedUsd: 0, supported: false },
      },
    },
    {
      slug: "eneba",
      name: "Eneba",
      shortName: "Eneba",
      safetyTier: "marketplace",
      safetyLabel: "Digital Marketplace",
      isOfficialBenchmark: false,
      uidOnlyGuaranteed: true,
      requiresAccountLogin: false,
      checkoutFees: {
        card: { percent: 5.5, fixedUsd: 0.45, supported: true },
        paypal: { percent: 6.2, fixedUsd: 0.45, supported: true },
        "apple-pay": { percent: 5.5, fixedUsd: 0.45, supported: true },
        "razer-gold": { percent: 0, fixedUsd: 0, supported: false },
      },
    },
  ],
  games: [
    {
      slug: "genshin-impact",
      name: "Genshin Impact",
      shortName: "Genshin Impact",
      publisher: "HoYoverse",
      category: "gacha-rpg",
      categoryLabel: "Gacha & RPG",
      isGiftCard: false,
      currencyName: "Genesis Crystals",
      unitBasis: 100,
      unitLabel: "100 Crystals",
      uidRequired: true,
      supportsFirstTimeDouble: true,
      supportedRegions: ["us", "gb", "eu", "ca", "au", "sg", "jp"],
      packs: [
        {
          id: "6480",
          label: "6,480 + 1,600 Genesis Crystals",
          currencyUnits: 6480,
          standardBonusUnits: 1600,
          firstTimeDoubleEligible: true,
          officialPriceUsd: 99.99,
          offers: [
            {
              platformSlug: "official-store",
              listedPriceUsd: 99.99,
              deliveryMethod: "Official Store Direct",
              deliveryMinutes: "Instant",
              inStock: true,
            },
            {
              platformSlug: "lootbar",
              listedPriceUsd: 83.49,
              deliveryMethod: "UID Direct Top-Up",
              deliveryMinutes: "2–5 min",
              inStock: true,
            },
          ],
        },
      ],
    },
    {
      slug: "steam",
      name: "Steam Wallet",
      shortName: "Steam",
      publisher: "Valve",
      category: "gift-card",
      categoryLabel: "Digital Gift Card",
      isGiftCard: true,
      currencyName: "Steam Wallet USD",
      unitBasis: 10,
      unitLabel: "$10 Credit",
      uidRequired: false,
      supportsFirstTimeDouble: false,
      supportedRegions: ["us", "gb", "eu", "ca", "au", "sg"],
      packs: [
        {
          id: "50",
          label: "$50 Steam Gift Card",
          currencyUnits: 50,
          standardBonusUnits: 0,
          firstTimeDoubleEligible: false,
          officialPriceUsd: 50,
          offers: [
            {
              platformSlug: "official-store",
              listedPriceUsd: 50,
              deliveryMethod: "Official Store Direct",
              deliveryMinutes: "Instant",
              inStock: true,
            },
            {
              platformSlug: "eneba",
              listedPriceUsd: 44,
              deliveryMethod: "Marketplace Key",
              deliveryMinutes: "Instant",
              inStock: true,
            },
          ],
        },
      ],
    },
  ],
};

function makeFixtureHtml(): string {
  const payload = JSON.stringify({
    initialFxRates: FIXTURE_SNAPSHOT.fxRates,
    games: FIXTURE_SNAPSHOT.games,
    platforms: FIXTURE_SNAPSHOT.platforms,
    updatedAt: FIXTURE_SNAPSHOT.updatedAt,
  });
  const escaped = JSON.stringify(payload).slice(1, -1);
  return `<html><script>self.__next_f.push([1,"${escaped}"])</script></html>`;
}

function makeFixtureClient(): TopUpChartClient {
  const html = makeFixtureHtml();
  const mockFetch: typeof fetch = async () =>
    new Response(html, { status: 200, headers: { "Content-Type": "text/html" } });
  return new TopUpChartClient({ fetchImpl: mockFetch });
}

describe("parseTopUpHtmlSnapshot", () => {
  it("extracts balanced games, platforms, updatedAt, and FX rates from RSC HTML", () => {
    const parsed = parseTopUpHtmlSnapshot(makeFixtureHtml());
    assert.equal(parsed.updatedAt, "2026-12-12");
    assert.equal(parsed.games.length, 2);
    assert.equal(parsed.platforms.length, 3);
    assert.equal(parsed.fxRates.JPY, 160);
  });
});

describe("TopUpChart MCP tools (fixture-backed)", () => {
  it("compare_game_topup_rates computes exact post-fee USD and local totals", async () => {
    const client = makeFixtureClient();
    const res = await handleCompareGameTopupRates(client, {
      game: "Genshin Impact",
      pack: "6480",
      payment_method: "card",
      currency: "EUR",
      first_time_double: true,
    });
    assert.equal(res.found, true);
    assert.equal(res.bestOffer?.platformSlug, "lootbar");
    // 83.49 * 0.025 + 0.30 = 2.38725 -> 2.39; total = 85.88
    assert.equal(res.bestOffer?.trueTotalUsd, 85.88);
    assert.equal(res.offers?.[0].effectiveUnits, 12960);
    assert.equal(res.offers?.[0].trueTotalLocalFormatted, "€79.01");
    assert.equal(res.citationUrl, "https://topupchart.com/games/genshin-impact");
  });

  it("find_cheapest_topup_region respects regional marketplace coverage (eneba unavailable in sg)", async () => {
    const client = makeFixtureClient();
    const res = await handleFindCheapestTopupRegion(client, {
      game: "steam",
      payment_method: "card",
    });
    assert.equal(res.found, true);
    // Eneba card: 44 * 0.055 + 0.45 = 2.87 -> $46.87 in us/gb/eu/ca/au; sg falls back to official $50.00
    assert.equal(res.cheapestRegionSummary?.cheapestTrueTotalUsd, 46.87);
    assert.ok(res.cheapestRegionSummary?.cheapestRegions.includes("us"));
    assert.ok(!res.cheapestRegionSummary?.cheapestRegions.includes("sg"));
    assert.equal(res.cheapestRegionSummary?.regionalUsdSpread, 3.13);
    const sgRow = res.regions?.find((r) => r.region === "sg");
    assert.equal(sgRow?.cheapestOffer?.platformSlug, "official-store");
    assert.equal(sgRow?.cheapestOffer?.trueTotalUsd, 50);
  });
});
