// ---------------------------------------------------------------------------
// The performance budget script (milestone M3): the gzip maths and the
// pass/fail logic of scripts/check-budget.mjs. No build and no browser here —
// the filesystem cases use a throwaway directory under the OS temp dir.
// ---------------------------------------------------------------------------

import test from "node:test";
import assert from "node:assert/strict";
import { gzipSync } from "node:zlib";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  JS_GZIP_BUDGET_BYTES,
  GZIP_LEVEL,
  gzipSize,
  collectJsAssets,
  totalGzipBytes,
  checkBudget,
  formatBytes,
} from "../scripts/check-budget.mjs";

/* ---- gzip maths ------------------------------------------------------- */

test("gzipSize matches zlib at the level Vite reports", () => {
  assert.equal(GZIP_LEVEL, 6);
  const buf = Buffer.from("the ruins are quiet tonight ".repeat(500));
  assert.equal(gzipSize(buf), gzipSync(buf, { level: 6 }).length);
});

test("repetitive code gzips far smaller than it is", () => {
  const buf = Buffer.from("export function walk() { return 1; }\n".repeat(400));
  const gz = gzipSize(buf);
  assert.ok(gz < buf.length / 5, `${gz} should be well under ${buf.length}`);
  assert.ok(gz > 0);
});

test("a bigger file gzips bigger", () => {
  const small = gzipSize(Buffer.from("const a = 1;"));
  const big = gzipSize(Buffer.from("const a = 1;\n".repeat(5000)));
  assert.ok(big > small);
});

test("totalGzipBytes sums the assets and an empty list is zero", () => {
  assert.equal(totalGzipBytes([]), 0);
  assert.equal(
    totalGzipBytes([{ gzipBytes: 100 }, { gzipBytes: 250 }, { gzipBytes: 1 }]),
    351
  );
});

test("formatBytes uses the 1000-byte kB Vite prints", () => {
  assert.equal(formatBytes(960618), "960.62 kB");
  assert.equal(formatBytes(1000), "1.00 kB");
  assert.equal(formatBytes(0), "0.00 kB");
});

/* ---- the budget ------------------------------------------------------- */

test("the budget is the 1,000,000 bytes stated in docs/perf.md", () => {
  assert.equal(JS_GZIP_BUDGET_BYTES, 1_000_000);
  const doc = readFileSync(
    path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "docs", "perf.md"),
    "utf8"
  );
  assert.ok(
    doc.includes("1,000,000") || doc.includes("1000 kB"),
    "docs/perf.md must state the same budget the script enforces"
  );
});

/* ---- checkBudget over a real directory -------------------------------- */

function tempDist(files) {
  const dir = mkdtempSync(path.join(tmpdir(), "p3d-budget-"));
  mkdirSync(path.join(dir, "assets"), { recursive: true });
  for (const [name, body] of Object.entries(files)) {
    writeFileSync(path.join(dir, "assets", name), body);
  }
  return dir;
}

test("collectJsAssets reads every .js under assets and ignores the rest", () => {
  const dir = tempDist({
    "index-abc.js": "const a = 1;".repeat(50),
    "chunk-def.js": "const b = 2;".repeat(50),
    "index-abc.css": "body { color: red }",
  });
  try {
    const assets = collectJsAssets(dir);
    assert.deepEqual(
      assets.map((a) => a.name),
      ["chunk-def.js", "index-abc.js"],
      "sorted, .js only"
    );
    for (const a of assets) {
      assert.equal(a.gzipBytes, gzipSync(readFileSync(a.file), { level: 6 }).length);
      assert.ok(a.rawBytes > 0);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("a build under the budget passes and reports its headroom", () => {
  const dir = tempDist({ "index-abc.js": "const a = 1;".repeat(100) });
  try {
    const r = checkBudget(dir, 1_000_000);
    assert.equal(r.ok, true);
    assert.equal(r.reason, "");
    assert.ok(r.totalGzipBytes > 0);
    assert.equal(r.headroomBytes, 1_000_000 - r.totalGzipBytes);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("a build over the budget fails and says by how much", () => {
  const dir = tempDist({ "index-abc.js": "const a = 1;".repeat(4000) });
  try {
    const r = checkBudget(dir, 100);
    assert.equal(r.ok, false);
    assert.ok(r.headroomBytes < 0);
    assert.match(r.reason, /over the/);
    assert.match(r.reason, /budget by/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("a build exactly on the budget passes — the limit is inclusive", () => {
  const dir = tempDist({ "index-abc.js": "const a = 1;".repeat(200) });
  try {
    const assets = collectJsAssets(dir);
    const total = totalGzipBytes(assets);
    assert.equal(checkBudget(dir, total).ok, true);
    assert.equal(checkBudget(dir, total - 1).ok, false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("a missing dist/ fails with a message that says to build first", () => {
  const r = checkBudget(path.join(tmpdir(), "p3d-no-such-dist-dir-xyz"));
  assert.equal(r.ok, false);
  assert.match(r.reason, /npm run build/);
  assert.equal(r.totalGzipBytes, 0);
});

test("a dist with no .js asset fails rather than passing on zero bytes", () => {
  const dir = tempDist({ "index-abc.css": "body {}" });
  try {
    const r = checkBudget(dir);
    assert.equal(r.ok, false);
    assert.match(r.reason, /no \.js asset/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
