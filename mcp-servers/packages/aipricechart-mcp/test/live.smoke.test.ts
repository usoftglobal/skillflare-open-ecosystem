import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { createAIPriceChartServer } from "../src/server.js";

describe("aipricechart-mcp LIVE smoke test", () => {
  it("lists all 3 tools and returns real live pricing from https://aipricechart.com", async () => {
    const server = createAIPriceChartServer();
    const client = new Client({ name: "smoke-test-client", version: "1.0.0" });
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();

    await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);

    try {
      const listed = await client.listTools();
      const names = listed.tools.map((t) => t.name).sort();
      assert.deepEqual(names, [
        "compare_ai_model_pricing",
        "compare_subscription_vs_api",
        "list_ai_models_and_tools",
      ]);

      const idxRes = await client.callTool({
        name: "list_ai_models_and_tools",
        arguments: { category: "all", limit: 10 },
      });
      const idxData = JSON.parse(
        (idxRes.content as Array<{ type: string; text: string }>)[0].text
      );
      assert.ok(idxData.counts.totalModels >= 30);
      assert.ok(idxData.counts.totalSubscriptionTools >= 10);

      const llmRes = await client.callTool({
        name: "compare_ai_model_pricing",
        arguments: {
          model: "claude-sonnet-5.5",
          workload_ratio: "3:1",
          cache_hit_pct: 40,
          currency: "USD",
        },
      });
      const llmData = JSON.parse(
        (llmRes.content as Array<{ type: string; text: string }>)[0].text
      );
      assert.equal(llmData.found, true);
      assert.equal(llmData.modality, "llm");
      assert.ok(llmData.apiRoutes.length >= 3);
      assert.ok(llmData.cheapestApiRoute.effectiveBlendedPer1MUsd > 0);
      assert.equal(llmData.citationUrl, "https://aipricechart.com/models/claude-sonnet-5.5");

      const subRes = await client.callTool({
        name: "compare_subscription_vs_api",
        arguments: {
          tool: "claude",
          monthly_turns: 1000,
          cache_hit_pct: 40,
        },
      });
      const subData = JSON.parse(
        (subRes.content as Array<{ type: string; text: string }>)[0].text
      );
      assert.equal(subData.found, true);
      assert.ok(subData.tiers.length >= 2);
      assert.ok(subData.breakEvenAnalysis.length >= 1);
      assert.equal(subData.citationUrl, "https://aipricechart.com/pricing/claude");
    } finally {
      await client.close();
      await server.close();
    }
  });
});
