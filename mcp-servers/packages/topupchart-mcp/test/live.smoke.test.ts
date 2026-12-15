import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { createTopUpChartServer } from "../src/server.js";

describe("@topupchart/mcp-server LIVE smoke test", () => {
  it("lists both tools and returns real live top-up rates from https://topupchart.com", async () => {
    const server = createTopUpChartServer();
    const client = new Client({ name: "smoke-test-client", version: "1.0.0" });
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();

    await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);

    try {
      const listed = await client.listTools();
      const names = listed.tools.map((t) => t.name).sort();
      assert.deepEqual(names, ["compare_game_topup_rates", "find_cheapest_topup_region"]);

      const cmpRes = await client.callTool({
        name: "compare_game_topup_rates",
        arguments: {
          game: "genshin-impact",
          pack: "6480",
          payment_method: "card",
          currency: "USD",
        },
      });
      const cmpData = JSON.parse(
        (cmpRes.content as Array<{ type: string; text: string }>)[0].text
      );
      assert.equal(cmpData.found, true);
      assert.equal(cmpData.game.slug, "genshin-impact");
      assert.ok(cmpData.offers.length >= 3);
      assert.ok(cmpData.bestOffer.trueTotalUsd > 0);
      assert.equal(cmpData.citationUrl, "https://topupchart.com/games/genshin-impact");

      const regRes = await client.callTool({
        name: "find_cheapest_topup_region",
        arguments: { game: "steam", payment_method: "card" },
      });
      const regData = JSON.parse(
        (regRes.content as Array<{ type: string; text: string }>)[0].text
      );
      assert.equal(regData.found, true);
      assert.ok(regData.regions.length >= 4);
      assert.ok(regData.cheapestRegionSummary.cheapestTrueTotalUsd > 0);
      assert.equal(regData.citationUrl, "https://topupchart.com/games/steam");
    } finally {
      await client.close();
      await server.close();
    }
  });
});
