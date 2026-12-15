import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Works whether executed from test/ or .test-dist/test/
const extRoot = __dirname.includes(".test-dist")
  ? path.resolve(__dirname, "../..")
  : path.resolve(__dirname, "..");

function readPngDimensions(filePath: string): { width: number; height: number } {
  const buf = readFileSync(filePath);
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  assert.ok(buf.subarray(0, 8).equals(sig), `${filePath} must have valid PNG signature`);
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
  };
}

describe("Extension build output and Chrome Web Store zip verification", () => {
  it("produces valid MV3 dist/ files and crisp 16/48/128 PNG icons", () => {
    const distDir = path.join(extRoot, "dist");
    const requiredFiles = [
      "manifest.json",
      "background.js",
      "content.js",
      "popup.js",
      "popup.html",
      "styles.css",
      "icons/icon16.png",
      "icons/icon48.png",
      "icons/icon128.png",
    ];

    for (const rel of requiredFiles) {
      const full = path.join(distDir, rel);
      assert.ok(existsSync(full), `Missing built file: ${rel}`);
      assert.ok(statSync(full).size > 0, `Built file is empty: ${rel}`);
    }

    const manifest = JSON.parse(readFileSync(path.join(distDir, "manifest.json"), "utf8"));
    assert.equal(manifest.manifest_version, 3);
    assert.deepEqual(manifest.permissions, ["storage"]);
    assert.deepEqual(manifest.host_permissions, ["https://bestpricechart.com/*"]);
    assert.equal(manifest.background.service_worker, "background.js");

    assert.deepEqual(readPngDimensions(path.join(distDir, "icons/icon16.png")), {
      width: 16,
      height: 16,
    });
    assert.deepEqual(readPngDimensions(path.join(distDir, "icons/icon48.png")), {
      width: 48,
      height: 48,
    });
    assert.deepEqual(readPngDimensions(path.join(distDir, "icons/icon128.png")), {
      width: 128,
      height: 128,
    });
  });

  it("packages a Chrome Web Store-ready zip archive with manifest.json at root", () => {
    const manifest = JSON.parse(readFileSync(path.join(extRoot, "manifest.json"), "utf8"));
    const zipPath = path.join(extRoot, "release", `bestpricechart-extension-v${manifest.version}.zip`);
    assert.ok(existsSync(zipPath), `Expected zip archive at ${zipPath}`);
    assert.ok(statSync(zipPath).size > 5_000, "Zip archive size looks unexpectedly small");

    const listing = execFileSync("unzip", ["-Z1", zipPath], { encoding: "utf8" })
      .trim()
      .split(/\r?\n/);

    for (const entry of [
      "manifest.json",
      "background.js",
      "content.js",
      "popup.js",
      "popup.html",
      "styles.css",
      "icons/icon16.png",
      "icons/icon48.png",
      "icons/icon128.png",
    ]) {
      assert.ok(listing.includes(entry), `Zip missing required root entry: ${entry}`);
    }
  });
});
