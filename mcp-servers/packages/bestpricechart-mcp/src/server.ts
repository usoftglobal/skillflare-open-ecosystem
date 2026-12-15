import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { BestPriceChartClient } from "./client.js";
import {
  handleCheckListingTrap,
  handleGetCategoryPriceBand,
  handleSearchFairPrice,
} from "./tools.js";

export const SERVER_NAME = "@bestpricechart/mcp-server";
export const SERVER_VERSION = "1.0.0";

export function createBestPriceChartServer(
  client: BestPriceChartClient = new BestPriceChartClient()
): McpServer {
  const server = new McpServer({
    name: SERVER_NAME,
    version: SERVER_VERSION,
  });

  server.registerTool(
    "search_fair_price",
    {
      title: "Search Fair Product Price Bands",
      description:
        "Look up live USD fair price bands (interquartile fair low, median, fair high), complete main-unit sample counts, observed accessory trap floors, and canonical bestpricechart.com citation URLs for consumer products.",
      inputSchema: {
        query: z
          .string()
          .min(1)
          .describe("Product name, brand, model, or slug (e.g. 'Apple iPhone 12', 'Meta Quest 3', 'Sony PlayStation 4')."),
        sector: z
          .string()
          .optional()
          .describe("Optional sector key or name filter (e.g. 'electronics', 'kitchen', 'energy-tools')."),
        limit: z
          .number()
          .int()
          .min(1)
          .max(20)
          .optional()
          .describe("Maximum markets to return (1–20, default 5)."),
        include_offers: z
          .boolean()
          .optional()
          .describe("When true, also fetches up to 5 verified complete-unit offers for top matches."),
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async (args) => {
      const result = await handleSearchFairPrice(client, args);
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(result, null, 2),
          },
        ],
      };
    }
  );

  server.registerTool(
    "check_listing_trap",
    {
      title: "Check Listing for Accessory Traps & Price Fairness",
      description:
        "Inspect a marketplace listing title and optional price/shipping against BestPriceChart's live fair price bands to flag accessory-only, replacement-part, empty-box, or parts-only traps and calculate price delta vs fair market value.",
      inputSchema: {
        title: z
          .string()
          .min(1)
          .describe("Exact marketplace listing title (e.g. from eBay or Amazon)."),
        listed_price_usd: z
          .number()
          .positive()
          .optional()
          .describe("Listed asking price in USD."),
        shipping_usd: z
          .number()
          .min(0)
          .optional()
          .describe("Shipping cost in USD (defaults to 0)."),
        product_query: z
          .string()
          .optional()
          .describe("Optional main product name to match against if the listing title is noisy."),
        market_slug: z
          .string()
          .optional()
          .describe("Optional exact BestPriceChart market slug (e.g. 'meta-quest-3')."),
        condition: z
          .enum(["new", "open-box", "refurbished", "used"])
          .optional()
          .describe("Item condition for deal threshold calculation (default 'used')."),
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async (args) => {
      const result = await handleCheckListingTrap(client, args);
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(result, null, 2),
          },
        ],
      };
    }
  );

  server.registerTool(
    "get_category_price_band",
    {
      title: "Get Category or Sector Price Band",
      description:
        "Aggregate live USD fair price bands across a BestPriceChart sector (e.g. 'electronics', 'kitchen', 'energy-tools', 'sports-cycling') or sub-category (e.g. 'Smartphones', 'Mirrorless & DSLR Cameras'), returning true median-of-medians, IQR, trap counts, and canonical citation URLs.",
      inputSchema: {
        category: z
          .string()
          .min(1)
          .describe("Sector key (e.g. 'electronics'), sector name, or category name (e.g. 'Smartphones')."),
        sort_by: z
          .enum(["demand", "median_asc", "median_desc"])
          .optional()
          .describe("Ordering of representative markets (default 'demand')."),
        limit: z
          .number()
          .int()
          .min(1)
          .max(25)
          .optional()
          .describe("Maximum representative markets to list (1–25, default 10)."),
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async (args) => {
      const result = await handleGetCategoryPriceBand(client, args);
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(result, null, 2),
          },
        ],
      };
    }
  );

  return server;
}
