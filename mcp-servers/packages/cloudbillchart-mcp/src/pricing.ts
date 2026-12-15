import type { CloudPlan } from "./client.js";

export type BillingTerm = "on-demand" | "1yr" | "3yr";
export type OsType = "linux" | "windows";

/**
 * Published CloudBillChart block-storage ($/GB/mo) and managed Postgres entry-tier
 * monthly reference rates per provider, used only when a caller requests extra storage
 * beyond a plan's included disk or explicitly enables include_managed_postgres.
 */
export const PROVIDER_ADDON_RATES: Record<
  string,
  { extraStoragePerGbUsd: number; managedPostgresMonthlyUsd: number; displayName: string }
> = {
  hetzner: { extraStoragePerGbUsd: 0.048, managedPostgresMonthlyUsd: 16.5, displayName: "Hetzner Cloud" },
  "aws-ec2": { extraStoragePerGbUsd: 0.08, managedPostgresMonthlyUsd: 68.0, displayName: "AWS EC2" },
  "azure-vm": { extraStoragePerGbUsd: 0.075, managedPostgresMonthlyUsd: 74.0, displayName: "Microsoft Azure" },
  "google-cloud": { extraStoragePerGbUsd: 0.08, managedPostgresMonthlyUsd: 71.0, displayName: "Google Cloud" },
  vultr: { extraStoragePerGbUsd: 0.1, managedPostgresMonthlyUsd: 15.0, displayName: "Vultr" },
  digitalocean: { extraStoragePerGbUsd: 0.1, managedPostgresMonthlyUsd: 15.0, displayName: "DigitalOcean" },
  linode: { extraStoragePerGbUsd: 0.1, managedPostgresMonthlyUsd: 60.0, displayName: "Akamai Linode" },
  ovhcloud: { extraStoragePerGbUsd: 0.055, managedPostgresMonthlyUsd: 26.0, displayName: "OVHcloud" },
  contabo: { extraStoragePerGbUsd: 0.04, managedPostgresMonthlyUsd: 14.0, displayName: "Contabo" },
  scaleway: { extraStoragePerGbUsd: 0.088, managedPostgresMonthlyUsd: 29.0, displayName: "Scaleway" },
  netcup: { extraStoragePerGbUsd: 0.035, managedPostgresMonthlyUsd: 14.0, displayName: "Netcup" },
  "oracle-cloud": { extraStoragePerGbUsd: 0.0255, managedPostgresMonthlyUsd: 54.0, displayName: "Oracle Cloud (OCI)" },
  "alibaba-cloud": { extraStoragePerGbUsd: 0.085, managedPostgresMonthlyUsd: 62.0, displayName: "Alibaba Cloud" },
  "tencent-cloud": { extraStoragePerGbUsd: 0.08, managedPostgresMonthlyUsd: 58.0, displayName: "Tencent Cloud" },
  upcloud: { extraStoragePerGbUsd: 0.1, managedPostgresMonthlyUsd: 25.0, displayName: "UpCloud" },
  hostinger: { extraStoragePerGbUsd: 0.05, managedPostgresMonthlyUsd: 15.0, displayName: "Hostinger" },
  racknerd: { extraStoragePerGbUsd: 0.04, managedPostgresMonthlyUsd: 12.0, displayName: "RackNerd" },
  "fly-io": { extraStoragePerGbUsd: 0.15, managedPostgresMonthlyUsd: 38.0, displayName: "Fly.io" },
};

export const HYPERSCALER_PROVIDERS = new Set(["aws-ec2", "azure-vm", "google-cloud"]);

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function resolvePlanRegion(plan: CloudPlan, requestedRegion?: string): string {
  if (requestedRegion && requestedRegion !== "all" && plan.regions.includes(requestedRegion)) {
    return requestedRegion;
  }
  if (plan.region && plan.region !== "global") {
    return plan.region;
  }
  return plan.regions[0] ?? "us-east";
}

export function getRegionalMonthlyComputeUsd(plan: CloudPlan, region: string): number {
  if (plan.regionPrices && typeof plan.regionPrices[region] === "number") {
    return plan.regionPrices[region];
  }
  return plan.monthlyUsd;
}

export function getDiscountPct(plan: CloudPlan, term: BillingTerm): number {
  if (term === "1yr") return plan.oneYearDiscountPct || 0;
  if (term === "3yr") return plan.threeYearDiscountPct || 0;
  return 0;
}

export interface PlanCostInput {
  region?: string;
  storageGb?: number;
  egressTb?: number;
  nodeCount?: number;
  os?: OsType;
  billingTerm?: BillingTerm;
  includeIpv4?: boolean;
  includeBackups?: boolean;
  includeManagedPostgres?: boolean;
}

export interface PricedPlanBreakdown {
  plan: CloudPlan;
  providerDisplayName: string;
  effectiveRegion: string;
  nodeCount: number;
  billingTerm: BillingTerm;
  appliedDiscountPct: number;
  os: OsType;
  unitComputeMonthlyUsd: number;
  computeMonthlyUsd: number;
  osAddonMonthlyUsd: number;
  extraStorageGbPerNode: number;
  extraStorageMonthlyUsd: number;
  backupsMonthlyUsd: number;
  includedEgressTb: number;
  billableEgressGb: number;
  egressPerGbUsd: number;
  egressMonthlyUsd: number;
  ipv4MonthlyUsd: number;
  managedPostgresMonthlyUsd: number;
  totalMonthlyUsd: number;
  totalAnnualUsd: number;
}

export function pricePlanForWorkload(plan: CloudPlan, input: PlanCostInput): PricedPlanBreakdown {
  const nodeCount = Math.max(1, Math.min(50, Math.round(input.nodeCount ?? 1)));
  const billingTerm: BillingTerm = input.billingTerm ?? "on-demand";
  const os: OsType = input.os ?? "linux";
  const effectiveRegion = resolvePlanRegion(plan, input.region);

  const baseMonthly = getRegionalMonthlyComputeUsd(plan, effectiveRegion);
  const appliedDiscountPct = getDiscountPct(plan, billingTerm);
  const unitComputeMonthlyUsd = round2(baseMonthly * (1 - appliedDiscountPct / 100));
  const computeMonthlyUsd = round2(unitComputeMonthlyUsd * nodeCount);

  const osAddonMonthlyUsd =
    os === "windows" ? round2((plan.windowsAddonMonthlyUsd || 0) * nodeCount) : 0;

  const addonMeta = PROVIDER_ADDON_RATES[plan.provider];
  const requestedStorage = Math.max(0, input.storageGb ?? 0);
  const extraStorageGbPerNode =
    requestedStorage > 0 ? Math.max(0, requestedStorage - plan.storageGb) : 0;
  const storageRate = addonMeta?.extraStoragePerGbUsd ?? 0.08;
  const extraStorageMonthlyUsd = round2(extraStorageGbPerNode * storageRate * nodeCount);

  const backupsMonthlyUsd = input.includeBackups
    ? round2((computeMonthlyUsd + extraStorageMonthlyUsd) * 0.2)
    : 0;

  const includedEgressTb = round2(plan.includedTb * nodeCount);
  const requestedEgressTb = Math.max(0, input.egressTb ?? 0);
  const billableEgressGb = round2(Math.max(0, requestedEgressTb - includedEgressTb) * 1000);
  const egressMonthlyUsd = round2(billableEgressGb * plan.egressPerGbUsd);

  const ipv4MonthlyUsd =
    input.includeIpv4 !== false ? round2(plan.ipv4MonthlyUsd * nodeCount) : 0;

  const managedPostgresMonthlyUsd = input.includeManagedPostgres
    ? round2(addonMeta?.managedPostgresMonthlyUsd ?? 0)
    : 0;

  const totalMonthlyUsd = round2(
    computeMonthlyUsd +
      osAddonMonthlyUsd +
      extraStorageMonthlyUsd +
      backupsMonthlyUsd +
      egressMonthlyUsd +
      ipv4MonthlyUsd +
      managedPostgresMonthlyUsd
  );

  return {
    plan,
    providerDisplayName: addonMeta?.displayName ?? plan.provider,
    effectiveRegion,
    nodeCount,
    billingTerm,
    appliedDiscountPct,
    os,
    unitComputeMonthlyUsd,
    computeMonthlyUsd,
    osAddonMonthlyUsd,
    extraStorageGbPerNode,
    extraStorageMonthlyUsd,
    backupsMonthlyUsd,
    includedEgressTb,
    billableEgressGb,
    egressPerGbUsd: plan.egressPerGbUsd,
    egressMonthlyUsd,
    ipv4MonthlyUsd,
    managedPostgresMonthlyUsd,
    totalMonthlyUsd,
    totalAnnualUsd: round2(totalMonthlyUsd * 12),
  };
}
