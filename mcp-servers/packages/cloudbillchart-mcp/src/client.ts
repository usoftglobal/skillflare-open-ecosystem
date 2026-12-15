export interface CloudRegion {
  slug: string;
  shortName: string;
  name: string;
  country: string;
  metro: string;
  continent: string;
  group: string;
  defaultCurrency: string;
}

export interface CloudPlan {
  id: string;
  provider: string;
  sku: string;
  name: string;
  family: string;
  instanceClass: "shared" | "dedicated" | "bare-metal" | string;
  arch: "x86" | "arm64" | string;
  vcpu: number;
  ramGb: number;
  storageGb: number;
  storageType: string;
  includedTb: number;
  monthlyUsd: number;
  hourlyUsd: number;
  oneYearDiscountPct: number;
  threeYearDiscountPct: number;
  windowsAddonMonthlyUsd: number;
  egressPerGbUsd: number;
  ipv4MonthlyUsd: number;
  region: string;
  regions: string[];
  regionPrices?: Record<string, number>;
  nativeCurrency?: string;
  nativeMonthlyPrice?: number;
  nativeRegionPrices?: Record<string, number>;
  source: string;
  cpuVendor?: string;
  cpuModel?: string;
  cpuGeneration?: string;
  marketEntityKey?: string;
}

export interface CloudPlansResponse {
  updatedAt: string;
  syncedAt: string;
  source: string;
  liveApiSources: string[];
  totalPlans: number;
  liveApiPlans: number;
  regions: CloudRegion[];
  plans: CloudPlan[];
}

export interface CloudBillChartClientOptions {
  baseUrl?: string;
  cacheTtlMs?: number;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

const DEFAULT_BASE_URL = "https://cloudbillchart.com";
const DEFAULT_CACHE_TTL_MS = 5 * 60 * 1000;
const DEFAULT_TIMEOUT_MS = 12_000;

const KNOWN_SPEC_GUIDES = new Set([
  "1-vcpu-2gb",
  "2-vcpu-2gb",
  "2-vcpu-4gb",
  "2-vcpu-8gb",
  "4-vcpu-8gb",
  "4-vcpu-16gb",
  "4-vcpu-32gb",
  "8-vcpu-16gb",
  "8-vcpu-32gb",
  "16-vcpu-64gb",
  "32-vcpu-128gb",
]);

export class CloudBillChartClient {
  readonly baseUrl: string;
  private readonly cacheTtlMs: number;
  private readonly timeoutMs: number;
  private readonly fetchImpl: typeof fetch;
  private cache: { data: CloudPlansResponse; fetchedAt: number } | null = null;

  constructor(options: CloudBillChartClientOptions = {}) {
    const rawBase = options.baseUrl ?? process.env.CLOUDBILLCHART_BASE_URL ?? DEFAULT_BASE_URL;
    this.baseUrl = rawBase.replace(/\/+$/, "");
    const envTtl = Number(process.env.CLOUDBILLCHART_CACHE_TTL_MS);
    this.cacheTtlMs =
      options.cacheTtlMs ??
      (Number.isFinite(envTtl) && envTtl > 0 ? envTtl : DEFAULT_CACHE_TTL_MS);
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  instanceUrl(planId: string): string {
    return `${this.baseUrl}/instances/${encodeURIComponent(planId)}`;
  }

  specUrl(vcpu?: number, ramGb?: number): string {
    if (vcpu && ramGb) {
      const slug = `${Math.round(vcpu)}-vcpu-${Math.round(ramGb)}gb`;
      if (KNOWN_SPEC_GUIDES.has(slug)) {
        return `${this.baseUrl}/specs/${slug}`;
      }
    }
    return `${this.baseUrl}/`;
  }

  egressCalculatorUrl(): string {
    return `${this.baseUrl}/calculators/egress-calculator`;
  }

  async getPlans(forceRefresh = false): Promise<CloudPlansResponse> {
    const now = Date.now();
    if (!forceRefresh && this.cache && now - this.cache.fetchedAt < this.cacheTtlMs) {
      return this.cache.data;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const url = `${this.baseUrl}/api/plans`;
      const res = await this.fetchImpl(url, {
        method: "GET",
        headers: {
          Accept: "application/json",
          "User-Agent": "cloudbillchart-mcp/1.0.0 (+https://cloudbillchart.com)",
        },
        signal: controller.signal,
      });
      if (!res.ok) {
        throw new Error(`CloudBillChart API returned HTTP ${res.status} for /api/plans`);
      }
      const data = (await res.json()) as CloudPlansResponse;
      if (!data || !Array.isArray(data.plans)) {
        throw new Error("Invalid /api/plans payload from CloudBillChart API");
      }
      this.cache = { data, fetchedAt: now };
      return data;
    } finally {
      clearTimeout(timer);
    }
  }
}
