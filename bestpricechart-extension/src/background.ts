import { buildOffersUrl, evaluateListing } from "./evaluator.js";
import type {
  EvaluationResult,
  IndexStatusResponse,
  ParsedListing,
  RuntimeMessage,
  SearchIndexPayload,
} from "./types.js";

const SEARCH_INDEX_URL = "https://bestpricechart.com/api/search-index";
const STORAGE_KEY_INDEX = "bpc_search_index_v1";
const CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutes
const FETCH_TIMEOUT_MS = 10_000;

interface StoredIndexRecord {
  fetchedAtMs: number;
  payload: SearchIndexPayload;
}

let memoryCache: StoredIndexRecord | null = null;
let inFlightFetch: Promise<StoredIndexRecord> | null = null;
const tabEvaluations = new Map<number, EvaluationResult>();

async function readStoredCache(): Promise<StoredIndexRecord | null> {
  try {
    const result = await chrome.storage.local.get(STORAGE_KEY_INDEX);
    const rec = result?.[STORAGE_KEY_INDEX] as StoredIndexRecord | undefined;
    if (rec && rec.payload && Array.isArray(rec.payload.items) && typeof rec.fetchedAtMs === "number") {
      return rec;
    }
  } catch {
    // storage unavailable
  }
  return null;
}

async function writeStoredCache(record: StoredIndexRecord): Promise<void> {
  try {
    await chrome.storage.local.set({ [STORAGE_KEY_INDEX]: record });
  } catch {
    // quota/storage error shouldn't break evaluation
  }
}

async function fetchLiveSearchIndex(): Promise<StoredIndexRecord> {
  if (inFlightFetch) return inFlightFetch;
  inFlightFetch = (async () => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
    try {
      const res = await fetch(SEARCH_INDEX_URL, {
        method: "GET",
        headers: { Accept: "application/json" },
        signal: controller.signal,
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} from BestPriceChart`);
      }
      const payload = (await res.json()) as SearchIndexPayload;
      if (!payload || !Array.isArray(payload.items)) {
        throw new Error("Invalid search-index JSON payload");
      }
      const record: StoredIndexRecord = { fetchedAtMs: Date.now(), payload };
      memoryCache = record;
      await writeStoredCache(record);
      return record;
    } finally {
      clearTimeout(timer);
      inFlightFetch = null;
    }
  })();
  return inFlightFetch;
}

async function getSearchIndex(forceRefresh = false): Promise<{
  record: StoredIndexRecord | null;
  fromCache: boolean;
  errorMessage?: string;
}> {
  const now = Date.now();
  if (!forceRefresh && memoryCache && now - memoryCache.fetchedAtMs < CACHE_TTL_MS) {
    return { record: memoryCache, fromCache: true };
  }

  const stored = memoryCache ?? (await readStoredCache());
  if (stored && !memoryCache) {
    memoryCache = stored;
  }

  if (!forceRefresh && stored && now - stored.fetchedAtMs < CACHE_TTL_MS) {
    return { record: stored, fromCache: true };
  }

  try {
    const fresh = await fetchLiveSearchIndex();
    return { record: fresh, fromCache: false };
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : "Network unavailable";
    // Graceful stale-cache fallback if we have a real prior snapshot; never fabricate data
    if (stored) {
      return { record: stored, fromCache: true, errorMessage };
    }
    return { record: null, fromCache: false, errorMessage };
  }
}

function buildOfflineEvaluation(listing: ParsedListing, errorMessage: string): EvaluationResult {
  return {
    status: "OFFLINE",
    headline: "Offline — Index Unavailable",
    summary: `Unable to reach bestpricechart.com (${errorMessage}). No price band was fabricated.`,
    listing,
    landedPriceUsd: listing.listedPriceUsd,
    market: null,
    deltaFromMedianUsd: null,
    deltaFromMedianPct: null,
    deltaFromBandUsd: null,
    deltaFromBandPct: null,
    trapFlags: [],
    offersUrl: buildOffersUrl(null),
    snapshotUpdatedAt: null,
    totalTrackedMarkets: null,
    errorMessage,
  };
}

chrome.tabs.onRemoved.addListener((tabId) => {
  tabEvaluations.delete(tabId);
});

chrome.runtime.onMessage.addListener((message: RuntimeMessage, sender, sendResponse) => {
  if (!message || typeof message !== "object") return false;

  if (message.type === "EVALUATE_LISTING") {
    void (async () => {
      const { record, fromCache, errorMessage } = await getSearchIndex(false);
      const evaluation: EvaluationResult = record
        ? evaluateListing(message.listing, record.payload, { fromCache })
        : buildOfflineEvaluation(message.listing, errorMessage ?? "Network error");

      if (sender.tab?.id != null) {
        tabEvaluations.set(sender.tab.id, evaluation);
      }
      sendResponse(evaluation);
    })();
    return true;
  }

  if (message.type === "GET_TAB_EVALUATION") {
    void (async () => {
      let tabId = message.tabId;
      if (tabId == null) {
        const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
        tabId = tabs[0]?.id;
      }
      sendResponse(tabId != null ? tabEvaluations.get(tabId) ?? null : null);
    })();
    return true;
  }

  if (message.type === "GET_INDEX_STATUS" || message.type === "REFRESH_INDEX") {
    void (async () => {
      const force = message.type === "REFRESH_INDEX";
      const { record, errorMessage } = await getSearchIndex(force);
      const status: IndexStatusResponse = {
        loaded: Boolean(record),
        updatedAt: record?.payload.updatedAt ?? null,
        totalMarkets: record?.payload.total ?? null,
        fetchedAtMs: record?.fetchedAtMs ?? null,
        offline: !record,
        ...(errorMessage ? { errorMessage } : {}),
      };
      sendResponse(status);
    })();
    return true;
  }

  return false;
});
