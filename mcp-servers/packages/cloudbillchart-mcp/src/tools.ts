import { CloudBillChartClient } from "./client.js";
import {
  HYPERSCALER_PROVIDERS,
  pricePlanForWorkload,
  round2,
  type BillingTerm,
  type OsType,
  type PricedPlanBreakdown,
} from "./pricing.js";

export interface CompareCloudVpsArgs {
  min_vcpu?: number;
  max_vcpu?: number;
  min_ram_gb?: number;
  max_ram_gb?: number;
  min_storage_gb?: number;
  region?: string;
  arch?: "all" | "x86" | "arm64";
  instance_class?: "all" | "shared" | "dedicated" | "bare-metal";
  provider?: string;
  egress_tb?: number;
  include_ipv4?: boolean;
  os?: OsType;
  billing_term?: BillingTerm;
  limit?: number;
}

export async function handleCompareCloudVps(
  client: CloudBillChartClient,
  args: CompareCloudVpsArgs
) {
  const catalog = await client.getPlans();
  const region = args.region?.trim().toLowerCase() || "all";
  const arch = args.arch ?? "all";
  const instanceClass = args.instance_class ?? "all";
  const providerFilter = args.provider?.trim().toLowerCase();
  const os: OsType = args.os ?? "linux";
  const billingTerm: BillingTerm = args.billing_term ?? "on-demand";
  const egressTb = Math.max(0, args.egress_tb ?? 1);
  const includeIpv4 = args.include_ipv4 ?? true;
  const limit = Math.max(1, Math.min(30, Math.round(args.limit ?? 10)));

  const filtered = catalog.plans.filter((plan) => {
    if (args.min_vcpu !== undefined && plan.vcpu < args.min_vcpu) return false;
    if (args.max_vcpu !== undefined && plan.vcpu > args.max_vcpu) return false;
    if (args.min_ram_gb !== undefined && plan.ramGb < args.min_ram_gb) return false;
    if (args.max_ram_gb !== undefined && plan.ramGb > args.max_ram_gb) return false;
    if (args.min_storage_gb !== undefined && plan.storageGb < args.min_storage_gb) return false;
    if (region !== "all" && !plan.regions.includes(region)) return false;
    if (arch !== "all" && plan.arch !== arch) return false;
    if (instanceClass !== "all" && plan.instanceClass !== instanceClass) return false;
    if (providerFilter && plan.provider.toLowerCase() !== providerFilter) return false;
    if (os === "windows" && plan.windowsAddonMonthlyUsd <= 0) return false;
    return true;
  });

  const priced = filtered
    .map((plan) =>
      pricePlanForWorkload(plan, {
        region,
        egressTb,
        os,
        billingTerm,
        includeIpv4,
      })
    )
    .sort((a, b) => a.totalMonthlyUsd - b.totalMonthlyUsd || a.plan.monthlyUsd - b.plan.monthlyUsd);

  const top = priced.slice(0, limit);

  return {
    updatedAt: catalog.updatedAt,
    syncedAt: catalog.syncedAt,
    liveApiSources: catalog.liveApiSources,
    totalCatalogPlans: catalog.totalPlans,
    matchingPlanCount: priced.length,
    query: {
      min_vcpu: args.min_vcpu ?? null,
      max_vcpu: args.max_vcpu ?? null,
      min_ram_gb: args.min_ram_gb ?? null,
      max_ram_gb: args.max_ram_gb ?? null,
      min_storage_gb: args.min_storage_gb ?? null,
      region,
      arch,
      instance_class: instanceClass,
      provider: providerFilter ?? null,
      egress_tb: egressTb,
      include_ipv4: includeIpv4,
      os,
      billing_term: billingTerm,
    },
    plans: top.map((row) => ({
      id: row.plan.id,
      provider: row.plan.provider,
      providerName: row.providerDisplayName,
      sku: row.plan.sku,
      name: row.plan.name,
      family: row.plan.family,
      instanceClass: row.plan.instanceClass,
      arch: row.plan.arch,
      cpuModel: row.plan.cpuModel ?? null,
      vcpu: row.plan.vcpu,
      ramGb: row.plan.ramGb,
      storageGb: row.plan.storageGb,
      storageType: row.plan.storageType,
      effectiveRegion: row.effectiveRegion,
      includedEgressTb: row.includedEgressTb,
      egressPerGbUsd: row.egressPerGbUsd,
      computeMonthlyUsd: row.computeMonthlyUsd,
      osAddonMonthlyUsd: row.osAddonMonthlyUsd,
      egressMonthlyUsd: row.egressMonthlyUsd,
      ipv4MonthlyUsd: row.ipv4MonthlyUsd,
      totalMonthlyUsd: row.totalMonthlyUsd,
      totalAnnualUsd: row.totalAnnualUsd,
      appliedDiscountPct: row.appliedDiscountPct,
      provenance: row.plan.source,
      citationUrl: client.instanceUrl(row.plan.id),
    })),
    citationUrl: client.specUrl(args.min_vcpu, args.min_ram_gb),
    egressCalculatorUrl: client.egressCalculatorUrl(),
    ...(priced.length === 0
      ? {
          availableRegions: catalog.regions.map((r) => ({ slug: r.slug, name: r.shortName })),
          note: "No live CloudBillChart plans matched all constraints. Relax region, arch, or spec bounds.",
        }
      : {}),
  };
}

export interface EstimateMonthlyCloudBillArgs {
  vcpu: number;
  ram_gb: number;
  storage_gb?: number;
  egress_tb?: number;
  node_count?: number;
  region?: string;
  arch?: "all" | "x86" | "arm64";
  instance_class?: "all" | "shared" | "dedicated" | "bare-metal";
  os?: OsType;
  billing_term?: BillingTerm;
  include_ipv4?: boolean;
  include_backups?: boolean;
  include_managed_postgres?: boolean;
  providers?: string[];
  limit?: number;
}

export async function handleEstimateMonthlyCloudBill(
  client: CloudBillChartClient,
  args: EstimateMonthlyCloudBillArgs
) {
  const catalog = await client.getPlans();
  const region = args.region?.trim().toLowerCase() || "us-east";
  const arch = args.arch ?? "all";
  const instanceClass = args.instance_class ?? "all";
  const os: OsType = args.os ?? "linux";
  const billingTerm: BillingTerm = args.billing_term ?? "on-demand";
  const storageGb = Math.max(0, args.storage_gb ?? 0);
  const egressTb = Math.max(0, args.egress_tb ?? 1);
  const nodeCount = Math.max(1, Math.min(50, Math.round(args.node_count ?? 1)));
  const includeIpv4 = args.include_ipv4 ?? true;
  const includeBackups = args.include_backups ?? false;
  const includeManagedPostgres = args.include_managed_postgres ?? false;
  const limit = Math.max(1, Math.min(20, Math.round(args.limit ?? 10)));
  const providerSet = args.providers?.length
    ? new Set(args.providers.map((p) => p.trim().toLowerCase()))
    : null;

  const byProvider = new Map<string, PricedPlanBreakdown>();

  for (const plan of catalog.plans) {
    if (providerSet && !providerSet.has(plan.provider.toLowerCase())) continue;
    if (plan.vcpu < args.vcpu || plan.ramGb < args.ram_gb) continue;
    if (region !== "all" && !plan.regions.includes(region)) continue;
    if (arch !== "all" && plan.arch !== arch) continue;
    if (instanceClass !== "all" && plan.instanceClass !== instanceClass) continue;
    if (os === "windows" && plan.windowsAddonMonthlyUsd <= 0) continue;

    const priced = pricePlanForWorkload(plan, {
      region,
      storageGb,
      egressTb,
      nodeCount,
      os,
      billingTerm,
      includeIpv4,
      includeBackups,
      includeManagedPostgres,
    });

    const existing = byProvider.get(plan.provider);
    if (!existing || priced.totalMonthlyUsd < existing.totalMonthlyUsd) {
      byProvider.set(plan.provider, priced);
    }
  }

  const ranked = [...byProvider.values()].sort(
    (a, b) => a.totalMonthlyUsd - b.totalMonthlyUsd
  );

  const cheapest = ranked[0] ?? null;
  const hyperscalers = ranked.filter((r) => HYPERSCALER_PROVIDERS.has(r.plan.provider));
  const highestHyperscaler =
    hyperscalers.length > 0 ? hyperscalers[hyperscalers.length - 1] : null;

  const summary =
    cheapest && highestHyperscaler && highestHyperscaler.totalMonthlyUsd > cheapest.totalMonthlyUsd
      ? {
          cheapestProvider: cheapest.providerDisplayName,
          cheapestMonthlyUsd: cheapest.totalMonthlyUsd,
          highestHyperscaler: highestHyperscaler.providerDisplayName,
          highestHyperscalerMonthlyUsd: highestHyperscaler.totalMonthlyUsd,
          monthlySavingsVsHyperscalerUsd: round2(
            highestHyperscaler.totalMonthlyUsd - cheapest.totalMonthlyUsd
          ),
          annualSavingsVsHyperscalerUsd: round2(
            (highestHyperscaler.totalMonthlyUsd - cheapest.totalMonthlyUsd) * 12
          ),
          savingsPct: round2(
            ((highestHyperscaler.totalMonthlyUsd - cheapest.totalMonthlyUsd) /
              highestHyperscaler.totalMonthlyUsd) *
              100
          ),
        }
      : cheapest
        ? {
            cheapestProvider: cheapest.providerDisplayName,
            cheapestMonthlyUsd: cheapest.totalMonthlyUsd,
          }
        : null;

  return {
    updatedAt: catalog.updatedAt,
    syncedAt: catalog.syncedAt,
    liveApiSources: catalog.liveApiSources,
    workload: {
      vcpu: args.vcpu,
      ram_gb: args.ram_gb,
      storage_gb: storageGb,
      egress_tb: egressTb,
      node_count: nodeCount,
      region,
      arch,
      instance_class: instanceClass,
      os,
      billing_term: billingTerm,
      include_ipv4: includeIpv4,
      include_backups: includeBackups,
      include_managed_postgres: includeManagedPostgres,
    },
    providersMatched: ranked.length,
    summary,
    estimates: ranked.slice(0, limit).map((row) => ({
      provider: row.plan.provider,
      providerName: row.providerDisplayName,
      matchedSku: row.plan.sku,
      planId: row.plan.id,
      planName: row.plan.name,
      specs: {
        vcpu: row.plan.vcpu,
        ramGb: row.plan.ramGb,
        includedStorageGb: row.plan.storageGb,
        arch: row.plan.arch,
        instanceClass: row.plan.instanceClass,
      },
      effectiveRegion: row.effectiveRegion,
      breakdownUsd: {
        computeMonthly: row.computeMonthlyUsd,
        osAddonMonthly: row.osAddonMonthlyUsd,
        extraStorageMonthly: row.extraStorageMonthlyUsd,
        backupsMonthly: row.backupsMonthlyUsd,
        egressMonthly: row.egressMonthlyUsd,
        ipv4Monthly: row.ipv4MonthlyUsd,
        managedPostgresMonthly: row.managedPostgresMonthlyUsd,
        totalMonthly: row.totalMonthlyUsd,
        totalAnnual: row.totalAnnualUsd,
      },
      egressDetails: {
        includedEgressTb: row.includedEgressTb,
        billableEgressGb: row.billableEgressGb,
        egressPerGbUsd: row.egressPerGbUsd,
      },
      appliedDiscountPct: row.appliedDiscountPct,
      provenance: row.plan.source,
      citationUrl: client.instanceUrl(row.plan.id),
    })),
    citationUrl: client.specUrl(args.vcpu, args.ram_gb),
    egressCalculatorUrl: client.egressCalculatorUrl(),
  };
}
