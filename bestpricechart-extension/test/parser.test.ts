import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  detectMarketplace,
  extractItemId,
  parseProductPage,
  parseShippingUsd,
  parseUsdPrice,
  type DocumentLike,
} from "../src/parser.js";

function mockDocument(selectors: Record<string, string>, title = ""): DocumentLike {
  return {
    title,
    querySelector(selector: string) {
      if (selector in selectors) {
        return { textContent: selectors[selector] };
      }
      return null;
    },
  };
}

describe("parseUsdPrice & parseShippingUsd", () => {
  it("parses standard USD formats and rejects foreign currencies", () => {
    assert.deepEqual(parseUsdPrice("US $249.99"), {
      amountUsd: 249.99,
      currency: "USD",
      isUsd: true,
    });
    assert.deepEqual(parseUsdPrice("$1,299.50"), {
      amountUsd: 1299.5,
      currency: "USD",
      isUsd: true,
    });
    assert.deepEqual(parseUsdPrice("£199.00"), {
      amountUsd: null,
      currency: "GBP",
      isUsd: false,
    });
    assert.deepEqual(parseUsdPrice("EUR 310.00"), {
      amountUsd: null,
      currency: "EUR",
      isUsd: false,
    });
    assert.deepEqual(parseUsdPrice("C $285.00"), {
      amountUsd: null,
      currency: "CAD",
      isUsd: false,
    });
  });

  it("parses free and paid shipping cleanly", () => {
    assert.equal(parseShippingUsd("Free 3 day shipping"), 0);
    assert.equal(parseShippingUsd("+$14.95 Standard Shipping"), 14.95);
    assert.equal(parseShippingUsd(null), 0);
  });
});

describe("parseProductPage", () => {
  it("parses an eBay item page with title, price, shipping, condition, and item ID", () => {
    const doc = mockDocument({
      "h1.x-item-title__mainTitle span": "Meta Quest 3 128GB VR Headset - Complete",
      ".x-price-primary .ux-textspans": "US $389.00",
      ".ux-labels-values--shipping .ux-labels-values__values-content .ux-textspans": "+$12.50 shipping",
      ".x-item-condition-text .ux-textspans": "Used",
    });

    const parsed = parseProductPage(doc, "https://www.ebay.com/itm/123456789012?hash=abc");
    assert.ok(parsed);
    assert.equal(parsed.marketplace, "ebay");
    assert.equal(parsed.itemId, "123456789012");
    assert.equal(parsed.title, "Meta Quest 3 128GB VR Headset - Complete");
    assert.equal(parsed.listedPriceUsd, 389);
    assert.equal(parsed.shippingUsd, 12.5);
    assert.equal(parsed.condition, "used");
    assert.equal(parsed.isUsd, true);
  });

  it("parses an Amazon product page with ASIN, title, price, and Renewed condition", () => {
    const doc = mockDocument({
      "#productTitle": "  Apple iPhone 12, 64GB, Black - Unlocked (Renewed)  ",
      "#corePriceDisplay_desktop_feature_div .priceToPay .a-offscreen": "$219.95",
      "#deliveryBlockMessage": "FREE delivery Tuesday",
    });

    const parsed = parseProductPage(doc, "https://www.amazon.com/Apple-iPhone-12/dp/B08PP5MSVB/ref=sr_1_1");
    assert.ok(parsed);
    assert.equal(parsed.marketplace, "amazon");
    assert.equal(parsed.itemId, "B08PP5MSVB");
    assert.equal(parsed.title, "Apple iPhone 12, 64GB, Black - Unlocked (Renewed)");
    assert.equal(parsed.listedPriceUsd, 219.95);
    assert.equal(parsed.shippingUsd, 0);
    assert.equal(parsed.condition, "refurbished");
  });

  it("returns null on unsupported sites and extracts marketplace/IDs accurately", () => {
    assert.equal(detectMarketplace("https://example.com/product/123"), "unknown");
    assert.equal(parseProductPage(mockDocument({}), "https://example.com/product/123"), null);
    assert.equal(extractItemId("https://www.ebay.com/itm/sony-ps4/987654321098", "ebay"), "987654321098");
    assert.equal(extractItemId("https://www.amazon.com/gp/product/B09G9FPHY6", "amazon"), "B09G9FPHY6");
  });
});
