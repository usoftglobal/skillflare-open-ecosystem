import test from "node:test";
import assert from "node:assert/strict";
import { calculateTokenBudget, parseLlmsTxtEntries } from "../src/client.js";

test("parseLlmsTxtEntries extracts markdown entries with sections", () => {
  const md = `
# LLMBucket
## Flagship Price Comparison Views
- [AI Coding Plans](https://llmbucket.com/ai-coding-plans): Compare Cursor and Claude Code plans.
- [Provider Token Price](https://llmbucket.com/providers): Live direct API token rates.
`;
  const entries = parseLlmsTxtEntries(md);
  assert.equal(entries.length, 2);
  assert.equal(entries[0].section, "Flagship Price Comparison Views");
  assert.equal(entries[0].label, "AI Coding Plans");
  assert.equal(entries[0].url, "https://llmbucket.com/ai-coding-plans");
});

test("calculateTokenBudget accurately computes cache savings and batch discount", () => {
  const out = calculateTokenBudget({
    inputTokensPerMonth: 100_000_000,
    outputTokensPerMonth: 10_000_000,
    inputPricePer1MUsd: 3,
    outputPricePer1MUsd: 15,
    cacheReadPricePer1MUsd: 0.3,
    cacheHitRatio: 0.8,
    batchDiscountPct: 50,
  });
  // Uncached: 20M * $3 = $60; Cached: 80M * $0.3 = $24; Output: 10M * $15 = $150 => $234
  assert.equal(out.uncachedInputCostUsd, 60);
  assert.equal(out.cachedInputCostUsd, 24);
  assert.equal(out.outputCostUsd, 150);
  assert.equal(out.standardTotalUsd, 234);
  assert.equal(out.cacheSavingsUsd, 216);
  assert.equal(out.batchTotalUsd, 117);
});
