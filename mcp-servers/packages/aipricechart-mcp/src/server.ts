import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { AIPriceChartClient } from "./client.js";
import {
  handleCompareAiModelPricing,
  handleCompareSubscriptionVsApi,
  handleListAiModelsAndTools,
} from "./tools.js";

export const SERVER_NAME = "aipricechart-mcp";
export const SERVER_VERSION = "1.0.0";

const CURRENCY_ENUM = z.enum(["USD", "EUR", "GBP", "JPY", "CNY", "KRW"]);
const WORKLOAD_ENUM = z.enum(["3:1", "10:1", "1:1"]);

export function createAIPriceChartServer(
  client: AIPriceChartClient = new AIPriceChartClient()
): McpServer {
  const server = new McpServer({
    name: SERVER_NAME,
    version: SERVER_VERSION,
  });

  server.registerTool(
    "compare_ai_model_pricing",
    {
      title: "Compare Live AI Model Pricing Across Providers",
      description:
        "Fetch live cross-provider API token pricing (Official Direct API, AWS Bedrock, Google Vertex AI, Azure AI Foundry, OpenRouter +5.5% top-up fee, Batch -50%) or AIGC video/image/audio per-unit pricing plus flat-rate credit plans from aipricechart.com, with canonical citations.",
      inputSchema: {
        model: z
          .string()
          .min(1)
          .describe(
            "AI model name or slug (e.g. 'claude-sonnet-5.5', 'claude-opus-5.5', 'gpt-6.3-astra', 'gemini-4-neon', 'deepseek-v4-pro', 'seedance-2-5', 'kling-4-0', 'nano-banana-3')."
          ),
        workload_ratio: WORKLOAD_ENUM.optional().describe(
          "Input:output token ratio for LLM blended 1M-token normalization ('3:1' default, '10:1' agentic coding, '1:1' generation-heavy)."
        ),
        cache_hit_pct: z
          .number()
          .min(0)
          .max(100)
          .optional()
          .describe("Prompt cache hit rate percentage 0–100 (default 40)."),
        batch_mode: z
          .boolean()
          .optional()
          .describe("Use asynchronous Batch API (-50%) rates where available (default false)."),
        currency: CURRENCY_ENUM.optional().describe(
          "Output display currency converted using live ECB FX rates on aipricechart.com (default 'USD')."
        ),
        include_credit_plans: z
          .boolean()
          .optional()
          .describe("Include flat-rate subscriptions and credit-pack plans (default true)."),
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async (args) => {
      const result = await handleCompareAiModelPricing(client, args);
      return {
        content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
      };
    }
  );

  server.registerTool(
    "compare_subscription_vs_api",
    {
      title: "Compare Flat-Rate AI Subscription vs. Pay-As-You-Go API",
      description:
        "Calculate monthly pay-as-you-go LLM API cost vs. flat-rate AI subscription tiers (e.g. Claude Pro/Max, ChatGPT Plus/Pro, Cursor, Windsurf, Gemini, DeepSeek) and compute exact break-even turns per month using live rate cards from aipricechart.com.",
      inputSchema: {
        tool: z
          .string()
          .min(1)
          .describe("AI subscription tool name or slug (e.g. 'claude', 'chatgpt', 'cursor', 'windsurf', 'gemini', 'deepseek')."),
        monthly_turns: z
          .number()
          .int()
          .min(1)
          .optional()
          .describe("Estimated interactive turns/prompts per month (default 500)."),
        input_tokens_per_turn: z
          .number()
          .int()
          .min(100)
          .optional()
          .describe("Average input tokens per turn (defaults to tool benchmark or 12,000)."),
        output_tokens_per_turn: z
          .number()
          .int()
          .min(50)
          .optional()
          .describe("Average output tokens per turn (defaults to tool benchmark or 1,500)."),
        cache_hit_pct: z
          .number()
          .min(0)
          .max(100)
          .optional()
          .describe("Prompt cache hit rate percentage 0–100 (default 40)."),
        currency: CURRENCY_ENUM.optional().describe(
          "Output display currency (default 'USD')."
        ),
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async (args) => {
      const result = await handleCompareSubscriptionVsApi(client, args);
      return {
        content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
      };
    }
  );

  server.registerTool(
    "list_ai_models_and_tools",
    {
      title: "List Indexed AI Models, Subscription Tools & Comparisons",
      description:
        "Discover live flagship LLM, video, image, and audio models, AI subscription pricing pages, head-to-head comparisons, and audited providers indexed on aipricechart.com.",
      inputSchema: {
        category: z
          .enum(["all", "models", "subscriptions", "comparisons", "providers"])
          .optional()
          .describe("Filter catalog category (default 'all')."),
        query: z
          .string()
          .optional()
          .describe("Optional keyword filter (e.g. 'claude', 'deepseek', 'video', 'cursor')."),
        limit: z
          .number()
          .int()
          .min(1)
          .max(100)
          .optional()
          .describe("Maximum results per category (default 30)."),
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async (args) => {
      const result = await handleListAiModelsAndTools(client, args);
      return {
        content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
      };
    }
  );

  return server;
}
