export type Marketplace = "ebay" | "amazon" | "unknown";

export type ListingCondition = "new" | "open-box" | "refurbished" | "used" | "unknown";

export interface ParsedListing {
  marketplace: Marketplace;
  url: string;
  itemId: string | null;
  title: string;
  listedPriceUsd: number | null;
  shippingUsd: number;
  currency: string;
  isUsd: boolean;
  condition: ListingCondition;
  rawPriceText: string | null;
}

export interface SearchIndexItem {
  slug: string;
  name: string;
  sectorKey: string;
  sectorName: string;
  categoryName: string;
  demandRank: number;
  fairLow: number | null;
  median: number | null;
  fairHigh: number | null;
  minMain: number | null;
  maxMain: number | null;
  trapMinPrice: number | null;
  mainCount: number;
  trapCount: number;
  sampleSufficient: boolean;
  minSampleThreshold: number;
  isReplacementPart: boolean;
  usedOfferCount: number;
  usedMedianPrice: number | null;
}

export interface SearchIndexPayload {
  updatedAt: string;
  total: number;
  items: SearchIndexItem[];
}

export type EvaluationStatus =
  | "TRAP_WARNING"
  | "BELOW_BAND"
  | "FAIR"
  | "OVERPRICED"
  | "INSUFFICIENT_SAMPLE"
  | "NON_USD_CURRENCY"
  | "NO_PRICE"
  | "NO_MATCH"
  | "OFFLINE";

export interface TrapFlag {
  category:
    | "empty_box"
    | "for_parts"
    | "battery_or_charger"
    | "replacement_part"
    | "case_or_cover"
    | "manual_or_accessory"
    | "host_only"
    | "price_floor";
  severity: "high" | "medium";
  matchedText: string;
  message: string;
}

export interface EvaluationResult {
  status: EvaluationStatus;
  headline: string;
  summary: string;
  listing: ParsedListing;
  landedPriceUsd: number | null;
  market: {
    slug: string;
    name: string;
    sectorName: string;
    categoryName: string;
    fairLow: number | null;
    median: number | null;
    fairHigh: number | null;
    mainCount: number;
    trapCount: number;
    trapMinPrice: number | null;
    sampleSufficient: boolean;
    minSampleThreshold: number;
  } | null;
  deltaFromMedianUsd: number | null;
  deltaFromMedianPct: number | null;
  deltaFromBandUsd: number | null;
  deltaFromBandPct: number | null;
  trapFlags: TrapFlag[];
  offersUrl: string;
  snapshotUpdatedAt: string | null;
  totalTrackedMarkets: number | null;
  fromCache?: boolean;
  errorMessage?: string;
}

export type RuntimeMessage =
  | { type: "EVALUATE_LISTING"; listing: ParsedListing }
  | { type: "GET_TAB_EVALUATION"; tabId?: number }
  | { type: "GET_INDEX_STATUS" }
  | { type: "REFRESH_INDEX" };

export interface IndexStatusResponse {
  loaded: boolean;
  updatedAt: string | null;
  totalMarkets: number | null;
  fetchedAtMs: number | null;
  offline: boolean;
  errorMessage?: string;
}
