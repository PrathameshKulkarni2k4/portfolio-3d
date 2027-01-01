#!/usr/bin/env node
// ---------------------------------------------------------------------------
// Performance budget check (milestone M3).
//
// Reads the built dist/ and asserts that the gzip size of the JavaScript
// bundle stays under the budget stated in docs/perf.md. It is the enforced
// half of the budget: the frame-time numbers in that doc need a real browser,
// the download size does not — it is a pure function of the build output, so
// CI can fail a pull request that quietly adds 400 kB of dependency.
//
//   npm run build && npm run check:budget
//
// No dependencies, no browser. The maths is exported so test/budget.test.js
// can check it without touching the filesystem.
// ---------------------------------------------------------------------------

import { readdirSync, readFileSync, existsSync, statSync } from "node:fs";
import { gzipSync } from "node:zlib";
import path from "node:path";
import { fileURLToPath } from "node:url";

// The budget, in bytes of gzip output for ALL .js files under dist/assets.
// Set from the measured build on 2027-01-02: 960,618 bytes (960.62 kB) for
// dist/assets/index-*.js; after Lamplighter's Lane it measures 966,944 bytes
// (966.94 kB). The budget is a round 1,000,000 bytes — about 3% of headroom
// over today's number, so a normal change passes and a new
// three.js example module or a second physics engine does not.
// Stated again in docs/perf.md — keep the two in sync.
export const JS_GZIP_BUDGET_BYTES = 1_000_000;

// gzip level 6 is zlib's default and what Vite prints in its build report, so
// the number this script prints matches the number you see from `npm run build`.
export const GZIP_LEVEL = 6;

/** Gzip size in bytes of one buffer, at the level Vite reports. */
export function gzipSize(buffer, level = GZIP_LEVEL) {
  return gzipSync(buffer, { level }).length;
}

/** Every .js file under `<distDir>/assets`, sorted by name. */
export function collectJsAssets(distDir) {
  const assetsDir = path.join(distDir, "assets");
  if (!existsSync(assetsDir)) return [];
  return readdirSync(assetsDir)
    .filter((f) => f.endsWith(".js"))
    .sort()
    .map((name) => {
      const file = path.join(assetsDir, name);
      const raw = readFileSync(file);
      return { name, file, rawBytes: raw.length, gzipBytes: gzipSize(raw) };
    });
}

/** Sum of a list of byte counts. Trivial, and it is the number CI asserts on. */
export function totalGzipBytes(assets) {
  return assets.reduce((n, a) => n + a.gzipBytes, 0);
}

/**
 * The whole check as a pure-ish function of a directory:
 * { ok, budgetBytes, totalGzipBytes, headroomBytes, assets, reason }
 */
export function checkBudget(distDir, budgetBytes = JS_GZIP_BUDGET_BYTES) {
  const assets = collectJsAssets(distDir);
  const total = totalGzipBytes(assets);
  const base = {
    budgetBytes,
    totalGzipBytes: total,
    headroomBytes: budgetBytes - total,
    assets,
  };

  if (!existsSync(distDir)) {
    return { ...base, ok: false, reason: `no dist/ at ${distDir} — run npm run build first` };
  }
  if (assets.length === 0) {
    return { ...base, ok: false, reason: "no .js asset under dist/assets — the build is broken" };
  }
  if (total > budgetBytes) {
    return {
      ...base,
      ok: false,
      reason: `JS gzip ${formatBytes(total)} is over the ${formatBytes(budgetBytes)} budget by ${formatBytes(total - budgetBytes)}`,
    };
  }
  return { ...base, ok: true, reason: "" };
}

/** "960.62 kB" — 1 kB = 1000 bytes, the same unit Vite prints. */
export function formatBytes(bytes) {
  return `${(bytes / 1000).toFixed(2)} kB`;
}

function main() {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const distDir = path.resolve(process.argv[2] || path.join(here, "..", "dist"));
  const result = checkBudget(distDir);

  console.log("Performance budget — JS download size (gzip)");
  for (const a of result.assets) {
    console.log(
      `  ${a.name}  ${formatBytes(a.rawBytes)} raw → ${formatBytes(a.gzipBytes)} gzip`
    );
  }
  console.log(
    `  total gzip: ${formatBytes(result.totalGzipBytes)} of ${formatBytes(result.budgetBytes)} budget` +
      (result.ok ? ` (${formatBytes(result.headroomBytes)} headroom)` : "")
  );

  if (!result.ok) {
    console.error(`\nFAIL  ${result.reason}`);
    process.exitCode = 1;
    return;
  }
  console.log("\nOK  the bundle is inside the budget (see docs/perf.md)");
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
