import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { TopUpChartClient } from "./client.js";
import {
  handleCompareGameTopupRates,
  handleFindCheapestTopupRegion,
} from "./tools.js";

export const SERVER_NAME = "@topupchart/mcp-server";
export const SERVER_VERSION = "1.0.0";

const PAYMENT_METHOD_ENUM = z.enum(["card", "paypal", "apple-pay", "razer-gold"]);
const REGION_ENUM = z.enum(["us", "gb", "eu", "ca", "au", "sg", "jp"]);
const CURRENCY_ENUM = z.enum([
  "USD",
  "EUR",
  "GBP",
  "JPY",
  "CNY",
  "KRW",
  "HKD",
  "SGD",
  "CAD",
  "AUD",
  "CHF",
  "INR",
]);

export function createTopUpChartServer(
  client: TopUpChartClient = new TopUpChartClient()
): McpServer {
  const server = new McpServer({
    name: SERVER_NAME,
    version: SERVER_VERSION,
  });

  server.registerTool(
    "compare_game_topup_rates",
    {
      title: "Compare Game Top-Up & Gift Card Post-Fee Rates",
      description:
        "Compare live out-of-pocket USD and local-currency totals AFTER payment gateway fees (Card, PayPal, Apple Pay, Razer Gold) across UID-only game top-up platforms (LootBar, LDShop, Codashop, SEAGM, Razer Gold, Midasbuy) and gift card stores (Eneba, G2A) vs Official Store MSRP on topupchart.com.",
      inputSchema: {
        game: z
          .string()
          .min(1)
          .describe("Game or gift card name/slug (e.g. 'genshin-impact', 'valorant', 'pubg-mobile', 'steam', 'fortnite')."),
        pack: z
          .string()
          .optional()
          .describe("Optional pack ID, label, currency units, or approximate USD tier (defaults to flagship pack)."),
        payment_method: PAYMENT_METHOD_ENUM.optional().describe(
          "Checkout payment method for exact gateway fee calculation (default 'card')."
        ),
        region: REGION_ENUM.optional().describe(
          "Optional region filter ('us', 'gb', 'eu', 'ca', 'au', 'sg', 'jp')."
        ),
        currency: CURRENCY_ENUM.optional().describe(
          "Output display currency converted via live TopUpChart FX rates (defaults to region's currency or USD)."
        ),
        first_time_double: z
          .boolean()
          .optional()
          .describe("Apply first-time 2x currency bonus where eligible (default false)."),
        exclude_marketplaces: z
          .boolean()
          .optional()
          .describe("Exclude secondary key marketplaces (Eneba, G2A) and keep only official/UID partners."),
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async (args) => {
      const result = await handleCompareGameTopupRates(client, args);
      return {
        content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
      };
    }
  );

  server.registerTool(
    "find_cheapest_topup_region",
    {
      title: "Find Cheapest Supported Top-Up Region",
      description:
        "Evaluate every supported TopUpChart region (US, GB, EU, CA, AU, SG, JP) for a game pack, factoring in real regional platform availability, payment gateway fees, and live FX conversion rates, with canonical topupchart.com citations.",
      inputSchema: {
        game: z
          .string()
          .min(1)
          .describe("Game or gift card name/slug (e.g. 'genshin-impact', 'roblox', 'steam', 'honkai-star-rail')."),
        pack: z
          .string()
          .optional()
          .describe("Optional pack ID, label, currency units, or approximate USD tier (defaults to flagship pack)."),
        payment_method: PAYMENT_METHOD_ENUM.optional().describe(
          "Checkout payment method for fee calculation (default 'card')."
        ),
        first_time_double: z
          .boolean()
          .optional()
          .describe("Apply first-time 2x currency bonus where eligible (default false)."),
        exclude_marketplaces: z
          .boolean()
          .optional()
          .describe("Restrict to official stores and UID-only direct partners (exclude Eneba/G2A)."),
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async (args) => {
      const result = await handleFindCheapestTopupRegion(client, args);
      return {
        content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
      };
    }
  );

  return server;
}
