import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { LlmBucketClient, calculateTokenBudget } from "./client.js";

export const SERVER_NAME = "llmbucket-mcp";
export const SERVER_VERSION = "1.0.0";

export function createLlmBucketServer(client = new LlmBucketClient()): McpServer {
  const server = new McpServer({
    name: SERVER_NAME,
    version: SERVER_VERSION,
  });

  server.registerTool(
    "search_llm_pricing",
    {
      title: "Search LLMBucket Pricing Index",
      description:
        "Search live verified LLM API models, cloud providers, AIGC rates, and comparison links from llmbucket.com/llms.txt.",
      inputSchema: {
        query: z.string().min(1).describe("Model, vendor, or topic query (e.g. 'claude', 'deepseek', 'coding', 'video')"),
        limit: z.number().int().min(1).max(30).default(10).describe("Maximum matching entries to return"),
      },
    },
    async ({ query, limit }) => {
      const { entries, sourceUrl } = await client.fetchIndex();
      const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
      const matched = entries
        .filter((e) => {
          const hay = `${e.section} ${e.label} ${e.summary} ${e.url}`.toLowerCase();
          return terms.every((t) => hay.includes(t));
        })
        .slice(0, limit);
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(
              {
                source: sourceUrl,
                query,
                count: matched.length,
                entries: matched,
              },
              null,
              2
            ),
          },
        ],
      };
    }
  );

  server.registerTool(
    "calculate_token_budget",
    {
      title: "Calculate Monthly LLM Token Cost",
      description:
        "Compute exact monthly LLM API spend including prompt-caching hit ratio savings and batch API discounts.",
      inputSchema: {
        inputTokensPerMonth: z.number().nonnegative().describe("Monthly input tokens (e.g. 50000000 for 50M)"),
        outputTokensPerMonth: z.number().nonnegative().describe("Monthly output tokens (e.g. 10000000 for 10M)"),
        inputPricePer1MUsd: z.number().nonnegative().describe("Standard input price in USD per 1M tokens"),
        outputPricePer1MUsd: z.number().nonnegative().describe("Standard output price in USD per 1M tokens"),
        cacheReadPricePer1MUsd: z
          .number()
          .nonnegative()
          .optional()
          .describe("Prompt-cache read price in USD per 1M tokens (defaults to 10% of input price)"),
        cacheHitRatio: z
          .number()
          .min(0)
          .max(1)
          .default(0)
          .describe("Fraction of input tokens served from prompt cache (0.0 to 1.0)"),
        batchDiscountPct: z
          .number()
          .min(0)
          .max(90)
          .default(50)
          .describe("Batch API discount percentage (default 50%)"),
      },
    },
    async (args) => {
      const result = calculateTokenBudget({ ...args, baseUrl: client.origin });
      return {
        content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
      };
    }
  );

  server.registerTool(
    "list_ai_coding_plans",
    {
      title: "List AI Coding Subscriptions & Tools",
      description:
        "List verified AI coding subscription comparisons, provider calculators, and free tier hubs on LLMBucket.",
      inputSchema: {},
    },
    async () => {
      const { entries, sourceUrl } = await client.fetchIndex();
      const filtered = entries.filter((e) =>
        /coding|plan|provider|calculator|subscription|free/i.test(`${e.section} ${e.label} ${e.url}`)
      );
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(
              {
                source: sourceUrl,
                portalUrl: `${client.origin}/ai-coding-plans`,
                count: filtered.length,
                entries: filtered.slice(0, 25),
              },
              null,
              2
            ),
          },
        ],
      };
    }
  );

  return server;
}
