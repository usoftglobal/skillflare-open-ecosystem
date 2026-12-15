import type { EvaluationResult, EvaluationStatus, IndexStatusResponse, RuntimeMessage } from "./types.js";

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function fmtUsd(value: number | null): string {
  if (value == null || !Number.isFinite(value)) return "—";
  return `$${value.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
}

function dotClass(status: EvaluationStatus): string {
  switch (status) {
    case "FAIR":
      return "dot--fair";
    case "BELOW_BAND":
      return "dot--below";
    case "OVERPRICED":
      return "dot--overpriced";
    case "TRAP_WARNING":
      return "dot--trap";
    default:
      return "dot--neutral";
  }
}

function renderEvaluation(container: HTMLElement, result: EvaluationResult | null): void {
  if (!result) {
    container.innerHTML = `
      <section class="card">
        <div class="card-title">Open an eBay or Amazon listing</div>
        <p class="card-text">
          Visit any product page on <strong>ebay.com/itm/*</strong> or <strong>amazon.com/dp/*</strong>
          to automatically check real USD fair-price bands and accessory/parts-only traps.
        </p>
        <a class="btn-primary" href="https://bestpricechart.com/deals?utm_source=chrome_ext&utm_medium=extension" target="_blank" rel="noopener noreferrer">
          Browse Verified Below-Band Deals
        </a>
      </section>
      <section class="card privacy-note">
        <strong>Zero personal data collected.</strong> Only the public BestPriceChart price index is fetched; your browsing history never leaves your device.
      </section>
    `;
    return;
  }

  const market = result.market;
  const hasBand = Boolean(
    market && market.sampleSufficient && market.fairLow != null && market.median != null && market.fairHigh != null
  );

  const bandGrid = hasBand && market
    ? `<div class="band-grid">
         <div>
           <div class="metric-label">Fair Low</div>
           <div class="metric-val">${fmtUsd(market.fairLow)}</div>
         </div>
         <div>
           <div class="metric-label">Median</div>
           <div class="metric-val">${fmtUsd(market.median)}</div>
         </div>
         <div>
           <div class="metric-label">Fair High</div>
           <div class="metric-val">${fmtUsd(market.fairHigh)}</div>
         </div>
       </div>`
    : "";

  const trapBox =
    result.trapFlags.length > 0
      ? `<div class="trap-alert">${escapeHtml(result.trapFlags.map((f) => f.message).join(" "))}</div>`
      : "";

  container.innerHTML = `
    <section class="card">
      <div class="status-line">
        <span class="dot ${dotClass(result.status)}"></span>
        <span class="status-headline">${escapeHtml(result.headline)}</span>
      </div>
      <div class="listing-title">${escapeHtml(result.listing.title)}</div>
      <p class="card-text">${escapeHtml(result.summary)}</p>
      ${trapBox}
      ${bandGrid}
      <div class="meta-row">
        <span>Listed: ${fmtUsd(result.landedPriceUsd)}</span>
        <span>${market ? `${market.mainCount} verified units` : result.listing.marketplace.toUpperCase()}</span>
      </div>
      <a class="btn-primary" href="${escapeHtml(result.offersUrl)}" target="_blank" rel="noopener noreferrer">
        ${market ? `View ${escapeHtml(market.name)} on BestPriceChart` : "Open BestPriceChart"}
      </a>
    </section>
  `;
}

async function initPopup(): Promise<void> {
  const contentEl = document.getElementById("popup-content");
  const statusEl = document.getElementById("index-status");
  if (!contentEl || !statusEl) return;

  try {
    const evalMsg: RuntimeMessage = { type: "GET_TAB_EVALUATION" };
    const statusMsg: RuntimeMessage = { type: "GET_INDEX_STATUS" };
    const [evaluation, indexStatus] = (await Promise.all([
      chrome.runtime.sendMessage(evalMsg),
      chrome.runtime.sendMessage(statusMsg),
    ])) as [EvaluationResult | null, IndexStatusResponse | null];

    renderEvaluation(contentEl, evaluation);

    if (indexStatus?.loaded && indexStatus.updatedAt) {
      statusEl.textContent = `${indexStatus.totalMarkets ?? 0} markets · Snapshot ${indexStatus.updatedAt}`;
    } else if (indexStatus?.offline) {
      statusEl.textContent = "Index offline";
    } else {
      statusEl.textContent = "Index ready";
    }
  } catch {
    renderEvaluation(contentEl, null);
    statusEl.textContent = "Ready";
  }
}

void initPopup();
