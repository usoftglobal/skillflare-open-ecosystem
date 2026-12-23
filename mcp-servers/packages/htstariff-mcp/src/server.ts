import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { calculateEuSmallParcelDuty, calculateMpfHmf, calculateUsLandedCost } from "./tariff.js";

export const SERVER_NAME = "htstariff-mcp";
export const SERVER_VERSION = "1.0.0";

export function createHtsTariffServer(): McpServer {
  const server = new McpServer({
    name: SERVER_NAME,
    version: SERVER_VERSION,
  });

  server.registerTool(
    "calculate_us_landed_cost",
    {
      title: "Calculate US Import Landed Cost",
      description:
        "Compute total US import landed cost including MFN duty, Section 301/232/reciprocal tariffs, CBP FY2027 MPF (0.3464%, $34.58–$670.86), and ocean HMF (0.125%).",
      inputSchema: {
        customsValueUsd: z.number().nonnegative().describe("Commercial invoice customs value (FOB) in USD"),
        freightUsd: z.number().nonnegative().default(0).describe("International freight cost in USD"),
        insuranceUsd: z.number().nonnegative().default(0).describe("Cargo insurance cost in USD"),
        mfnDutyPct: z.number().nonnegative().describe("Base HTSUS MFN duty rate percentage (e.g. 5.3)"),
        additionalTariffPct: z
          .number()
          .nonnegative()
          .default(0)
          .describe("Additional Section 301 / 232 / reciprocal tariff percentage (e.g. 25)"),
        transportMode: z.enum(["ocean", "air", "truck", "rail"]).describe("Primary transport mode into the US"),
        entryType: z.enum(["formal", "informal"]).optional().describe("Override formal vs informal entry classification"),
        units: z.number().int().positive().optional().describe("Optional unit count to calculate per-unit landed cost"),
      },
    },
    async (args) => ({
      content: [{ type: "text", text: JSON.stringify(calculateUsLandedCost(args), null, 2) }],
    })
  );

  server.registerTool(
    "calculate_mpf_hmf",
    {
      title: "Calculate CBP FY2027 MPF & HMF",
      description:
        "Calculate US Merchandise Processing Fee (CBP FY2027: 0.3464%, min $34.58, max $670.86) and Harbor Maintenance Fee (0.125% ocean only).",
      inputSchema: {
        customsValueUsd: z.number().nonnegative().describe("Shipment customs value in USD"),
        transportMode: z.enum(["ocean", "air", "truck", "rail"]).describe("Mode of transport"),
        entryType: z.enum(["formal", "informal"]).optional().describe("Formal (> $2,500) or informal entry"),
      },
    },
    async (args) => ({
      content: [{ type: "text", text: JSON.stringify(calculateMpfHmf(args), null, 2) }],
    })
  );

  server.registerTool(
    "calculate_eu_small_parcel_duty",
    {
      title: "Calculate EU 2026 Small-Parcel Duty & IOSS VAT",
      description:
        "Calculate landed cost under the EU July 1, 2026 customs reform (€150 exemption repeal + €3/item flat duty + destination IOSS VAT).",
      inputSchema: {
        parcelValueEur: z.number().nonnegative().describe("Declared goods value in EUR"),
        shippingEur: z.number().nonnegative().default(0).describe("Shipping charge in EUR"),
        itemCount: z.number().int().positive().describe("Number of items in parcel (€3 flat duty per item)"),
        countryCode: z.string().length(2).default("DE").describe("2-letter EU destination country code (e.g. DE, FR, NL)"),
        vatRatePct: z.number().nonnegative().optional().describe("Optional custom destination VAT rate percentage"),
      },
    },
    async (args) => ({
      content: [{ type: "text", text: JSON.stringify(calculateEuSmallParcelDuty(args), null, 2) }],
    })
  );

  return server;
}
