import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { CloudBillChartClient, type CloudPlansResponse } from "../src/client.js";
import { pricePlanForWorkload } from "../src/pricing.js";
import { handleCompareCloudVps, handleEstimateMonthlyCloudBill } from "../src/tools.js";

const FIXTURE_PLANS: CloudPlansResponse = {
  updatedAt: "2026-12-15",
  syncedAt: "2026-12-14T20:15:11Z",
  source: "erp",
  liveApiSources: ["vultr", "linode", "azure", "aws", "oracle-cloud"],
  totalPlans: 3,
  liveApiPlans: 2,
  regions: [
    {
      slug: "us-east",
      shortName: "US East",
      name: "US East (Northern Virginia & New York)",
      country: "United States",
      metro: "Ashburn, VA",
      continent: "North America",
      group: "na",
      defaultCurrency: "USD",
    },
    {
      slug: "eu-frankfurt",
      shortName: "EU Frankfurt",
      name: "EU Central (Frankfurt)",
      country: "Germany",
      metro: "Frankfurt",
      continent: "Europe",
      group: "eu",
      defaultCurrency: "EUR",
    },
  ],
  plans: [
    {
      id: "hetzner-cx33",
      provider: "hetzner",
      sku: "CX33",
      name: "Hetzner CX33",
      family: "Shared x86",
      instanceClass: "shared",
      arch: "x86",
      vcpu: 4,
      ramGb: 8,
      storageGb: 80,
      storageType: "nvme",
      includedTb: 20,
      monthlyUsd: 6.49,
      hourlyUsd: 0.01,
      oneYearDiscountPct: 0,
      threeYearDiscountPct: 0,
      windowsAddonMonthlyUsd: 0,
      egressPerGbUsd: 0.001,
      ipv4MonthlyUsd: 0.6,
      region: "eu-frankfurt",
      regions: ["eu-frankfurt", "us-east"],
      regionPrices: { "eu-frankfurt": 6.49, "us-east": 7.49 },
      source: "verified_rate_card",
    },
    {
      id: "aws-ec2-t4g-large",
      provider: "aws-ec2",
      sku: "t4g.large",
      name: "AWS EC2 t4g.large",
      family: "T4g Graviton2",
      instanceClass: "shared",
      arch: "arm64",
      vcpu: 2,
      ramGb: 8,
      storageGb: 0,
      storageType: "ebs",
      includedTb: 0.1,
      monthlyUsd: 49.06,
      hourlyUsd: 0.0672,
      oneYearDiscountPct: 36,
      threeYearDiscountPct: 58,
      windowsAddonMonthlyUsd: 0,
      egressPerGbUsd: 0.09,
      ipv4MonthlyUsd: 3.65,
      region: "us-east",
      regions: ["us-east", "eu-frankfurt"],
      regionPrices: { "us-east": 49.06, "eu-frankfurt": 55.2 },
      source: "live_api",
    },
    {
      id: "aws-ec2-c7g-xlarge",
      provider: "aws-ec2",
      sku: "c7g.xlarge",
      name: "AWS EC2 c7g.xlarge",
      family: "C7g Graviton3",
      instanceClass: "dedicated",
      arch: "arm64",
      vcpu: 4,
      ramGb: 8,
      storageGb: 0,
      storageType: "ebs",
      includedTb: 0.1,
      monthlyUsd: 105.85,
      hourlyUsd: 0.145,
      oneYearDiscountPct: 38,
      threeYearDiscountPct: 60,
      windowsAddonMonthlyUsd: 0,
      egressPerGbUsd: 0.09,
      ipv4MonthlyUsd: 3.65,
      region: "us-east",
      regions: ["us-east", "eu-frankfurt"],
      regionPrices: { "us-east": 105.85, "eu-frankfurt": 118.4 },
      source: "live_api",
    },
  ],
};

function makeFixtureClient(): CloudBillChartClient {
  const mockFetch: typeof fetch = async () =>
    new Response(JSON.stringify(FIXTURE_PLANS), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  return new CloudBillChartClient({ fetchImpl: mockFetch });
}

describe("pricePlanForWorkload", () => {
  it("applies regional price, egress overage, extra storage, 1yr discount, and IPv4 accurately", () => {
    const aws = FIXTURE_PLANS.plans[2];
    const bill = pricePlanForWorkload(aws, {
      region: "us-east",
      storageGb: 100,
      egressTb: 5,
      nodeCount: 1,
      billingTerm: "1yr",
      includeIpv4: true,
    });

    // 105.85 * (1 - 0.38) = 65.627 -> 65.63
    assert.equal(bill.computeMonthlyUsd, 65.63);
    // 100 GB * 0.08 = $8.00
    assert.equal(bill.extraStorageMonthlyUsd, 8);
    // (5 - 0.1) * 1000 * 0.09 = 4900 * 0.09 = $441.00
    assert.equal(bill.billableEgressGb, 4900);
    assert.equal(bill.egressMonthlyUsd, 441);
    assert.equal(bill.ipv4MonthlyUsd, 3.65);
    assert.equal(bill.totalMonthlyUsd, 518.28);
  });
});

describe("CloudBillChart MCP tools (fixture-backed)", () => {
  it("compare_cloud_vps ranks plans by true monthly cost including egress", async () => {
    const client = makeFixtureClient();
    const res = await handleCompareCloudVps(client, {
      min_vcpu: 4,
      min_ram_gb: 8,
      region: "us-east",
      egress_tb: 5,
    });
    assert.equal(res.matchingPlanCount, 2);
    assert.equal(res.plans[0].id, "hetzner-cx33");
    assert.equal(res.plans[0].computeMonthlyUsd, 7.49);
    assert.equal(res.plans[0].egressMonthlyUsd, 0);
    assert.equal(res.plans[0].citationUrl, "https://cloudbillchart.com/instances/hetzner-cx33");
    assert.equal(res.citationUrl, "https://cloudbillchart.com/specs/4-vcpu-8gb");
    assert.equal(res.plans[1].id, "aws-ec2-c7g-xlarge");
    assert.equal(res.plans[1].egressMonthlyUsd, 441);
  });

  it("estimate_monthly_cloud_bill picks cheapest SKU per provider and computes savings vs hyperscaler", async () => {
    const client = makeFixtureClient();
    const res = await handleEstimateMonthlyCloudBill(client, {
      vcpu: 4,
      ram_gb: 8,
      storage_gb: 100,
      egress_tb: 5,
      region: "us-east",
    });
    assert.equal(res.providersMatched, 2);
    assert.equal(res.estimates[0].provider, "hetzner");
    assert.equal(res.estimates[1].provider, "aws-ec2");
    assert.ok(res.summary && "monthlySavingsVsHyperscalerUsd" in res.summary);
    assert.ok((res.summary.monthlySavingsVsHyperscalerUsd ?? 0) > 500);
  });
});
