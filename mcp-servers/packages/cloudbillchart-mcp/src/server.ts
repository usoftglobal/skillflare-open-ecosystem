import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { CloudBillChartClient } from "./client.js";
import { handleCompareCloudVps, handleEstimateMonthlyCloudBill } from "./tools.js";

export const SERVER_NAME = "@cloudbillchart/mcp-server";
export const SERVER_VERSION = "1.0.0";

export function createCloudBillChartServer(
  client: CloudBillChartClient = new CloudBillChartClient()
): McpServer {
  const server = new McpServer({
    name: SERVER_NAME,
    version: SERVER_VERSION,
  });

  server.registerTool(
    "compare_cloud_vps",
    {
      title: "Compare Cloud Server & VPS Plans",
      description:
        "Filter and rank live cloud server, VPS, and bare-metal SKUs across 18 providers (AWS, Azure, GCP, Hetzner, Vultr, DigitalOcean, Linode, OVHcloud, Oracle Cloud, etc.) and 16 regions from cloudbillchart.com, including compute, regional pricing, outbound egress overage, and IPv4 costs.",
      inputSchema: {
        min_vcpu: z.number().positive().optional().describe("Minimum vCPU count (e.g. 2, 4, 8)."),
        max_vcpu: z.number().positive().optional().describe("Maximum vCPU count."),
        min_ram_gb: z.number().positive().optional().describe("Minimum RAM in GB (e.g. 4, 8, 16)."),
        max_ram_gb: z.number().positive().optional().describe("Maximum RAM in GB."),
        min_storage_gb: z.number().min(0).optional().describe("Minimum included disk storage in GB."),
        region: z
          .string()
          .optional()
          .describe("Region slug (e.g. 'us-east', 'us-west', 'eu-frankfurt', 'ap-singapore', or 'all')."),
        arch: z.enum(["all", "x86", "arm64"]).optional().describe("CPU architecture filter (default 'all')."),
        instance_class: z
          .enum(["all", "shared", "dedicated", "bare-metal"])
          .optional()
          .describe("Instance class filter (default 'all')."),
        provider: z
          .string()
          .optional()
          .describe("Optional single provider slug (e.g. 'hetzner', 'aws-ec2', 'vultr', 'digitalocean')."),
        egress_tb: z
          .number()
          .min(0)
          .optional()
          .describe("Monthly outbound bandwidth in TB to factor into total cost (default 1 TB)."),
        include_ipv4: z
          .boolean()
          .optional()
          .describe("Include public IPv4 monthly cost (default true)."),
        os: z.enum(["linux", "windows"]).optional().describe("Operating system (default 'linux')."),
        billing_term: z
          .enum(["on-demand", "1yr", "3yr"])
          .optional()
          .describe("Billing commitment discount term (default 'on-demand')."),
        limit: z.number().int().min(1).max(30).optional().describe("Maximum plans to return (1–30, default 10)."),
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async (args) => {
      const result = await handleCompareCloudVps(client, args);
      return {
        content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
      };
    }
  );

  server.registerTool(
    "estimate_monthly_cloud_bill",
    {
      title: "Estimate Monthly Cloud Bill Across Providers",
      description:
        "Calculate an itemized monthly and annual cloud bill (compute, OS license, extra block storage, optional backups, outbound egress overage, IPv4, optional managed Postgres) across all matching providers from live cloudbillchart.com plans, showing exact savings vs hyperscalers.",
      inputSchema: {
        vcpu: z.number().positive().describe("Required vCPU per node (e.g. 4)."),
        ram_gb: z.number().positive().describe("Required RAM in GB per node (e.g. 8 or 16)."),
        storage_gb: z
          .number()
          .min(0)
          .optional()
          .describe("Desired total disk storage in GB per node (extra storage above plan included disk is priced per provider)."),
        egress_tb: z
          .number()
          .min(0)
          .optional()
          .describe("Total monthly outbound bandwidth egress in TB across the workload (default 1 TB)."),
        node_count: z.number().int().min(1).max(50).optional().describe("Number of compute nodes (default 1)."),
        region: z
          .string()
          .optional()
          .describe("Target region slug (default 'us-east'; use 'all' for global lowest)."),
        arch: z.enum(["all", "x86", "arm64"]).optional().describe("CPU architecture filter (default 'all')."),
        instance_class: z
          .enum(["all", "shared", "dedicated", "bare-metal"])
          .optional()
          .describe("Instance class filter (default 'all')."),
        os: z.enum(["linux", "windows"]).optional().describe("Operating system (default 'linux')."),
        billing_term: z
          .enum(["on-demand", "1yr", "3yr"])
          .optional()
          .describe("Billing commitment term (default 'on-demand')."),
        include_ipv4: z.boolean().optional().describe("Include 1 IPv4 per node (default true)."),
        include_backups: z.boolean().optional().describe("Include 20% automated snapshot backup overhead (default false)."),
        include_managed_postgres: z
          .boolean()
          .optional()
          .describe("Include entry-tier managed Postgres database cost per provider (default false)."),
        providers: z
          .array(z.string())
          .optional()
          .describe("Optional list of provider slugs to restrict comparison (e.g. ['aws-ec2', 'hetzner', 'vultr'])."),
        limit: z.number().int().min(1).max(20).optional().describe("Maximum providers to return (1–20, default 10)."),
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async (args) => {
      const result = await handleEstimateMonthlyCloudBill(client, args);
      return {
        content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
      };
    }
  );

  return server;
}
