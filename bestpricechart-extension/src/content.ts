import { parseProductPage } from "./parser.js";
import type { EvaluationResult, EvaluationStatus, RuntimeMessage } from "./types.js";

const HOST_ID = "bestpricechart-ext-root";

const SHADOW_STYLES = `
:host {
  all: initial;
  position: fixed;
  right: 18px;
  bottom: 18px;
  z-index: 2147483640;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, sans-serif;
  color: #0f172a;
}

*, *::before, *::after {
  box-sizing: border-box;
}

.bpc-wrap {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 8px;
}

.bpc-pill {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  border-radius: 999px;
  border: 1px solid rgba(15, 23, 42, 0.14);
  background: #ffffff;
  color: #0f172a;
  box-shadow: 0 8px 24px rgba(15, 23, 42, 0.14);
  cursor: pointer;
  font-size: 12.5px;
  font-weight: 600;
  line-height: 1.2;
  transition: transform 0.15s ease, box-shadow 0.15s ease;
}

.bpc-pill:hover {
  transform: translateY(-1px);
  box-shadow: 0 10px 28px rgba(15, 23, 42, 0.18);
}

.bpc-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
}

.bpc-dot--fair { background: #10b981; }
.bpc-dot--below { background: #0284c7; }
.bpc-dot--overpriced { background: #f59e0b; }
.bpc-dot--trap { background: #ef4444; }
.bpc-dot--neutral { background: #64748b; }

.bpc-brand {
  color: #64748b;
  font-weight: 500;
  font-size: 11px;
  border-left: 1px solid #e2e8f0;
  padding-left: 8px;
}

.bpc-drawer {
  width: 328px;
  background: #ffffff;
  border: 1px solid rgba(15, 23, 42, 0.12);
  border-radius: 12px;
  box-shadow: 0 16px 40px rgba(15, 23, 42, 0.18);
  overflow: hidden;
}

.bpc-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 11px 14px;
  background: #0f172a;
  color: #f8fafc;
}

.bpc-header-left {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.bpc-header-title {
  font-size: 12.5px;
  font-weight: 600;
  letter-spacing: 0.01em;
}

.bpc-header-actions {
  display: flex;
  align-items: center;
  gap: 4px;
}

.bpc-icon-btn {
  border: none;
  background: transparent;
  color: #94a3b8;
  cursor: pointer;
  width: 24px;
  height: 24px;
  border-radius: 6px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 14px;
  line-height: 1;
}

.bpc-icon-btn:hover {
  background: rgba(255, 255, 255, 0.12);
  color: #ffffff;
}

.bpc-body {
  padding: 13px 14px 14px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.bpc-status-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.bpc-status-label {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: 13.5px;
  font-weight: 700;
  color: #0f172a;
}

.bpc-market-name {
  font-size: 11.5px;
  color: #475569;
  font-weight: 500;
}

.bpc-summary {
  margin: 0;
  font-size: 12px;
  line-height: 1.48;
  color: #334155;
}

.bpc-band-box {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  padding: 10px 11px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.bpc-band-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 6px;
}

.bpc-metric-label {
  font-size: 10.5px;
  color: #64748b;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.bpc-metric-val {
  font-size: 13.5px;
  font-weight: 700;
  color: #0f172a;
  font-variant-numeric: tabular-nums;
}

.bpc-meter {
  position: relative;
  height: 6px;
  border-radius: 999px;
  background: #e2e8f0;
  margin-top: 4px;
}

.bpc-meter-band {
  position: absolute;
  top: 0;
  bottom: 0;
  left: 25%;
  width: 50%;
  background: rgba(16, 185, 129, 0.35);
  border-radius: 999px;
}

.bpc-meter-pin {
  position: absolute;
  top: -3px;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  border: 2px solid #ffffff;
  box-shadow: 0 1px 4px rgba(15, 23, 42, 0.35);
  transform: translateX(-50%);
}

.bpc-trap-box {
  background: #fef2f2;
  border: 1px solid #fecaca;
  border-radius: 8px;
  padding: 9px 10px;
  color: #991b1b;
  font-size: 11.5px;
  line-height: 1.45;
}

.bpc-trap-title {
  font-weight: 700;
  margin-bottom: 2px;
}

.bpc-cta {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  width: 100%;
  padding: 9px 12px;
  border-radius: 8px;
  background: #0f172a;
  color: #ffffff;
  text-decoration: none;
  font-size: 12.5px;
  font-weight: 600;
  transition: background 0.15s ease;
}

.bpc-cta:hover {
  background: #1e293b;
}

.bpc-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 10.5px;
  color: #64748b;
}

@media (prefers-color-scheme: dark) {
  .bpc-pill, .bpc-drawer {
    background: #0f172a;
    color: #f8fafc;
    border-color: rgba(148, 163, 184, 0.24);
  }
  .bpc-brand { border-left-color: rgba(148, 163, 184, 0.24); color: #94a3b8; }
  .bpc-header { background: #020617; }
  .bpc-status-label, .bpc-metric-val { color: #f8fafc; }
  .bpc-summary { color: #cbd5e1; }
  .bpc-market-name { color: #94a3b8; }
  .bpc-band-box { background: #1e293b; border-color: #334155; }
  .bpc-meter { background: #334155; }
  .bpc-trap-box { background: rgba(127, 29, 29, 0.35); border-color: rgba(248, 113, 113, 0.45); color: #fecaca; }
  .bpc-cta { background: #10b981; color: #022c22; }
  .bpc-cta:hover { background: #34d399; }
}
`;

function dotClassForStatus(status: EvaluationStatus): string {
  switch (status) {
    case "FAIR":
      return "bpc-dot--fair";
    case "BELOW_BAND":
      return "bpc-dot--below";
    case "OVERPRICED":
      return "bpc-dot--overpriced";
    case "TRAP_WARNING":
      return "bpc-dot--trap";
    default:
      return "bpc-dot--neutral";
  }
}

function pinColorForStatus(status: EvaluationStatus): string {
  switch (status) {
    case "FAIR":
      return "#10b981";
    case "BELOW_BAND":
      return "#0284c7";
    case "OVERPRICED":
      return "#f59e0b";
    case "TRAP_WARNING":
      return "#ef4444";
    default:
      return "#64748b";
  }
}

function fmtUsd(value: number | null): string {
  if (value == null || !Number.isFinite(value)) return "—";
  return `$${value.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
}

function computePinPercent(price: number, fairLow: number, fairHigh: number): number {
  const span = Math.max(1, fairHigh - fairLow);
  const rel = (price - fairLow) / span; // 0 at fairLow (25%), 1 at fairHigh (75%)
  const pct = 25 + rel * 50;
  return Math.max(4, Math.min(96, pct));
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

let isDismissed = false;
let isExpanded = false;
let lastSignature = "";
let currentResult: EvaluationResult | null = null;

function ensureShadowRoot(): ShadowRoot {
  let host = document.getElementById(HOST_ID);
  if (!host) {
    host = document.createElement("div");
    host.id = HOST_ID;
    document.documentElement.appendChild(host);
  }
  return host.shadowRoot ?? host.attachShadow({ mode: "open" });
}

function renderWidget(result: EvaluationResult): void {
  if (isDismissed) return;
  currentResult = result;
  const root = ensureShadowRoot();
  const dotCls = dotClassForStatus(result.status);
  const market = result.market;
  const hasBand = Boolean(
    market && market.sampleSufficient && market.fairLow != null && market.median != null && market.fairHigh != null
  );

  // Auto-expand drawer on high-signal Trap Warnings or Overpriced alerts once per item
  const pinHtml =
    hasBand && result.landedPriceUsd != null && market?.fairLow != null && market?.fairHigh != null
      ? `<div class="bpc-meter" aria-label="Asking price relative to fair band">
           <div class="bpc-meter-band"></div>
           <div class="bpc-meter-pin" style="left:${computePinPercent(
             result.landedPriceUsd,
             market.fairLow,
             market.fairHigh
           )}%;background:${pinColorForStatus(result.status)}"></div>
         </div>`
      : "";

  const bandHtml = hasBand && market
    ? `<div class="bpc-band-box">
         <div class="bpc-band-grid">
           <div>
             <div class="bpc-metric-label">Fair Low</div>
             <div class="bpc-metric-val">${fmtUsd(market.fairLow)}</div>
           </div>
           <div>
             <div class="bpc-metric-label">Median</div>
             <div class="bpc-metric-val">${fmtUsd(market.median)}</div>
           </div>
           <div>
             <div class="bpc-metric-label">Fair High</div>
             <div class="bpc-metric-val">${fmtUsd(market.fairHigh)}</div>
           </div>
         </div>
         ${pinHtml}
         <div class="bpc-meta">
           <span>Listed: ${fmtUsd(result.landedPriceUsd)}</span>
           <span>${market.mainCount} verified units${market.trapCount > 0 ? ` · ${market.trapCount} traps filtered` : ""}</span>
         </div>
       </div>`
    : "";

  const trapHtml =
    result.trapFlags.length > 0
      ? `<div class="bpc-trap-box" role="alert">
           <div class="bpc-trap-title">${
             result.trapFlags.some((f) => f.severity === "high")
               ? "Accessory / Parts Trap Alert"
               : "Bundle Completeness Note"
           }</div>
           <div>${escapeHtml(result.trapFlags.map((f) => f.message).join(" "))}</div>
         </div>`
      : "";

  const ctaLabel = market
    ? `View Verified ${escapeHtml(market.name)} Offers`
    : "Browse Verified Price Bands";

  const drawerHtml = isExpanded
    ? `<section class="bpc-drawer" aria-label="BestPriceChart fair price evaluation">
         <header class="bpc-header">
           <div class="bpc-header-left">
             <span class="bpc-dot ${dotCls}"></span>
             <span class="bpc-header-title">BestPriceChart</span>
           </div>
           <div class="bpc-header-actions">
             <button class="bpc-icon-btn" id="bpc-collapse" title="Collapse" aria-label="Collapse">−</button>
             <button class="bpc-icon-btn" id="bpc-dismiss" title="Hide on this page" aria-label="Dismiss">×</button>
           </div>
         </header>
         <div class="bpc-body">
           <div class="bpc-status-row">
             <span class="bpc-status-label">
               <span class="bpc-dot ${dotCls}"></span>
               ${escapeHtml(result.headline)}
             </span>
           </div>
           ${market ? `<div class="bpc-market-name">${escapeHtml(market.name)} · ${escapeHtml(market.sectorName)}</div>` : ""}
           <p class="bpc-summary">${escapeHtml(result.summary)}</p>
           ${trapHtml}
           ${bandHtml}
           <a class="bpc-cta" href="${escapeHtml(result.offersUrl)}" target="_blank" rel="noopener noreferrer">
             ${ctaLabel}
           </a>
           <div class="bpc-meta">
             <span>${result.snapshotUpdatedAt ? `Snapshot ${escapeHtml(result.snapshotUpdatedAt)}` : "Offline"}</span>
             <span>Zero tracking · MIT</span>
           </div>
         </div>
       </section>`
    : "";

  const pillHtml = `<button class="bpc-pill" id="bpc-toggle" type="button" aria-expanded="${isExpanded}">
    <span class="bpc-dot ${dotCls}"></span>
    <span>${escapeHtml(result.headline)}</span>
    <span class="bpc-brand">BestPriceChart</span>
  </button>`;

  root.innerHTML = `<style>${SHADOW_STYLES}</style><div class="bpc-wrap">${drawerHtml}${pillHtml}</div>`;

  root.getElementById("bpc-toggle")?.addEventListener("click", () => {
    isExpanded = !isExpanded;
    if (currentResult) renderWidget(currentResult);
  });

  root.getElementById("bpc-collapse")?.addEventListener("click", () => {
    isExpanded = false;
    if (currentResult) renderWidget(currentResult);
  });

  root.getElementById("bpc-dismiss")?.addEventListener("click", () => {
    isDismissed = true;
    document.getElementById(HOST_ID)?.remove();
  });
}

async function runEvaluation(): Promise<void> {
  if (isDismissed) return;
  const listing = parseProductPage(document, window.location.href);
  if (!listing) return;

  const signature = `${listing.url}|${listing.title}|${listing.listedPriceUsd}|${listing.shippingUsd}`;
  if (signature === lastSignature) return;
  lastSignature = signature;

  try {
    const msg: RuntimeMessage = { type: "EVALUATE_LISTING", listing };
    const result = (await chrome.runtime.sendMessage(msg)) as EvaluationResult | undefined;
    if (!result) return;
    if (result.status === "TRAP_WARNING") {
      isExpanded = true;
    }
    renderWidget(result);
  } catch {
    // Extension context invalidated during reload; fail silently
  }
}

// Initial evaluation + debounced observer for Amazon/eBay variant price changes
let debounceTimer: ReturnType<typeof setTimeout> | null = null;
const scheduleEvaluation = () => {
  if (debounceTimer) clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    void runEvaluation();
  }, 600);
};

void runEvaluation();

const observer = new MutationObserver(() => {
  scheduleEvaluation();
});

if (document.body) {
  observer.observe(document.body, { childList: true, subtree: true });
}
