import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as esbuild from "esbuild";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const distDir = path.join(rootDir, "dist");
const releaseDir = path.join(rootDir, "release");

const manifest = JSON.parse(readFileSync(path.join(rootDir, "manifest.json"), "utf8"));
const version = manifest.version || "1.0.0";
const zipPath = path.join(releaseDir, `bestpricechart-extension-v${version}.zip`);

// Clean dist and recreate
rmSync(distDir, { recursive: true, force: true });
mkdirSync(path.join(distDir, "icons"), { recursive: true });
mkdirSync(releaseDir, { recursive: true });

// Bundle MV3 scripts with esbuild
await Promise.all([
  esbuild.build({
    entryPoints: [path.join(rootDir, "src/background.ts")],
    bundle: true,
    format: "esm",
    target: ["chrome114", "edge114"],
    outfile: path.join(distDir, "background.js"),
    minify: true,
    legalComments: "none",
  }),
  esbuild.build({
    entryPoints: [path.join(rootDir, "src/content.ts")],
    bundle: true,
    format: "iife",
    target: ["chrome114", "edge114"],
    outfile: path.join(distDir, "content.js"),
    minify: true,
    legalComments: "none",
  }),
  esbuild.build({
    entryPoints: [path.join(rootDir, "src/popup.ts")],
    bundle: true,
    format: "esm",
    target: ["chrome114", "edge114"],
    outfile: path.join(distDir, "popup.js"),
    minify: true,
    legalComments: "none",
  }),
]);

// Copy static manifest, popup HTML/CSS, and PNG icons
cpSync(path.join(rootDir, "manifest.json"), path.join(distDir, "manifest.json"));
cpSync(path.join(rootDir, "src/popup.html"), path.join(distDir, "popup.html"));
cpSync(path.join(rootDir, "src/styles.css"), path.join(distDir, "styles.css"));
cpSync(path.join(rootDir, "assets/icons"), path.join(distDir, "icons"), { recursive: true });

// Package Chrome Web Store-ready zip archive (manifest.json at zip root)
if (existsSync(zipPath)) {
  rmSync(zipPath, { force: true });
}
execFileSync("zip", ["-rq", zipPath, "."], { cwd: distDir });

console.log(`Built extension dist/ and packaged ${zipPath}`);
