import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const distDir = path.join(rootDir, "dist");
const firefoxDistDir = path.join(rootDir, "dist-firefox");
const releaseDir = path.join(rootDir, "release");

if (!existsSync(path.join(distDir, "manifest.json"))) {
  throw new Error("dist/ is missing; run npm run build first (Chrome release zip stays untouched).");
}

const manifest = JSON.parse(readFileSync(path.join(distDir, "manifest.json"), "utf8"));
const version = manifest.version || "1.0.0";
const firefoxZipPath = path.join(releaseDir, `bestpricechart-extension-firefox-v${version}.zip`);

// Build Firefox MV3 manifest without mutating root manifest.json or Chrome dist/
const ffManifest = structuredClone(manifest);
// AMO enforces manifest "name" <= 45 chars (STORE_LISTING.md canonical <=45 title)
if (typeof ffManifest.name === "string" && ffManifest.name.length > 45) {
  ffManifest.name = "BestPriceChart — Fair Price & Trap Checker";
}
ffManifest.browser_specific_settings = {
  gecko: {
    id: "bestpricechart@bestpricechart.com",
    strict_min_version: "140.0",
    data_collection_permissions: {
      required: ["none"],
    },
  },
};

if (ffManifest.background && ffManifest.background.service_worker) {
  const sw = ffManifest.background.service_worker;
  const bgType = ffManifest.background.type;
  ffManifest.background = bgType ? { scripts: [sw], type: bgType } : { scripts: [sw] };
}

rmSync(firefoxDistDir, { recursive: true, force: true });
mkdirSync(releaseDir, { recursive: true });
cpSync(distDir, firefoxDistDir, { recursive: true });
writeFileSync(path.join(firefoxDistDir, "manifest.json"), JSON.stringify(ffManifest, null, 2) + "\n");

if (existsSync(firefoxZipPath)) {
  rmSync(firefoxZipPath, { force: true });
}
execFileSync("zip", ["-rq", firefoxZipPath, "."], { cwd: firefoxDistDir });
rmSync(firefoxDistDir, { recursive: true, force: true });

console.log(`Packaged Firefox MV3 archive: ${firefoxZipPath}`);
