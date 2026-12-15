import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { createBestPriceChartServer } from "../src/server.js";

describe("@bestpricechart/mcp-server LIVE smoke test", () => {
  it("lists all 3 tools and returns real live data from https://bestpricechart.com", async () => {
    const server = createBestPriceChartServer();
    const client = new Client({ name: "smoke-test-client", version: "1.0.0" });
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();

    await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);

    try {
      const listed = await client.listTools();
      const names = listed.tools.map((t) => t.name).sort();
      assert.deepEqual(names, [
        "check_listing_trap",
        "get_category_price_band",
        "search_fair_price",
      ]);

      // 1. Live search_fair_price
      const searchRes = await client.callTool({
        name: "search_fair_price",
        arguments: { query: "Apple iPhone 12", include_offers: true },
      });
      const searchText = (searchRes.content as Array<{ type: string; text: string }>)[0].text;
      const searchData = JSON.parse(searchText);
      assert.ok(searchData.totalCatalogMarkets >= 500, "Expected live catalog >= 500 markets");
      assert.ok(searchData.matches.length >= 1, "Expected iPhone 12 match");
      assert.equal(searchData.matches[0].slug, "apple-iphone-12");
      assert.ok(searchData.matches[0].fairBandUsd.median > 50, "Expected real positive median");
      assert.equal(
        searchData.matches[0].citationUrl,
        "https://bestpricechart.com/prices/apple-iphone-12"
      );

      // 2. Live check_listing_trap
      const trapRes = await client.callTool({
        name: "check_listing_trap",
        arguments: {
          title: "Meta Quest 3 Original Box Only - Empty Retail Packaging",
          listed_price_usd: 35,
        },
      });
      const trapData = JSON.parse(
        (trapRes.content as Array<{ type: string; text: string }>)[0].text
      );
      assert.equal(trapData.evaluation.priceVerdict, "TRAP_WARNING");
      assert.equal(trapData.titleTrapAnalysis.severity, "high");
      assert.ok(trapData.citationUrl.startsWith("https://bestpricechart.com/"));

      // 3. Live get_category_price_band
      const catRes = await client.callTool({
        name: "get_category_price_band",
        arguments: { category: "electronics", limit: 5 },
      });
      const catData = JSON.parse(
        (catRes.content as Array<{ type: string; text: string }>)[0].text
      );
      assert.equal(catData.sectorKey, "electronics");
      assert.ok(catData.totalMarkets >= 50);
      assert.ok(catData.categoryBandUsd.medianOfMedians > 0);
      assert.equal(catData.citationUrl, "https://bestpricechart.com/categories/electronics");
    } finally {
      await client.close();
      await server.close();
    }
  });
});
