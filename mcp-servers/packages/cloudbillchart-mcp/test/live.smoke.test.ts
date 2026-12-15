import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { createCloudBillChartServer } from "../src/server.js";

describe("@cloudbillchart/mcp-server LIVE smoke test", () => {
  it("lists both tools and returns real live cloud plans from https://cloudbillchart.com", async () => {
    const server = createCloudBillChartServer();
    const client = new Client({ name: "smoke-test-client", version: "1.0.0" });
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();

    await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);

    try {
      const listed = await client.listTools();
      const names = listed.tools.map((t) => t.name).sort();
      assert.deepEqual(names, ["compare_cloud_vps", "estimate_monthly_cloud_bill"]);

      const cmpRes = await client.callTool({
        name: "compare_cloud_vps",
        arguments: { min_vcpu: 4, min_ram_gb: 8, region: "us-east", egress_tb: 5, limit: 5 },
      });
      const cmpData = JSON.parse(
        (cmpRes.content as Array<{ type: string; text: string }>)[0].text
      );
      assert.ok(cmpData.totalCatalogPlans >= 300, "Expected >= 300 live cloud plans");
      assert.ok(cmpData.plans.length >= 3);
      assert.ok(cmpData.plans[0].totalMonthlyUsd > 0);
      assert.ok(cmpData.plans[0].citationUrl.startsWith("https://cloudbillchart.com/instances/"));

      const estRes = await client.callTool({
        name: "estimate_monthly_cloud_bill",
        arguments: {
          vcpu: 4,
          ram_gb: 8,
          storage_gb: 100,
          egress_tb: 5,
          region: "us-east",
          limit: 8,
        },
      });
      const estData = JSON.parse(
        (estRes.content as Array<{ type: string; text: string }>)[0].text
      );
      assert.ok(estData.providersMatched >= 5);
      assert.ok(estData.estimates[0].breakdownUsd.totalMonthly > 0);
      assert.equal(estData.citationUrl, "https://cloudbillchart.com/specs/4-vcpu-8gb");
    } finally {
      await client.close();
      await server.close();
    }
  });
});
