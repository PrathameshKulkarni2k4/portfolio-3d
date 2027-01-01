// ---------------------------------------------------------------------------
// The SEO block and the share card.
//
// These are the things a crawler or a link preview reads before it ever runs
// the game, so they are easy to break silently: a tag deleted from index.html,
// an og:image pointing at a file that is not there, a robots.txt that names a
// sitemap the build no longer writes. Each test below is one of those.
//
// Nothing here starts a browser.
// ---------------------------------------------------------------------------

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync, statSync } from "node:fs";
import { join } from "node:path";

import { buildSitemap, SITE_URL } from "../scripts/sitemap.mjs";

const ROOT = join(import.meta.dirname, "..");
const html = readFileSync(join(ROOT, "index.html"), "utf8");

const OG_IMAGE = `${SITE_URL}og.png`;

// a <meta> tag, whatever order its attributes are in
function meta(kind, name) {
  const re = new RegExp(`<meta[^>]*${kind}="${name}"[^>]*>`, "i");
  const tag = html.match(re)?.[0];
  if (!tag) return null;
  return tag.match(/content="([^"]*)"/i)?.[1] ?? null;
}

function jsonLd() {
  const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
  return blocks.flatMap((b) => {
    const data = JSON.parse(b[1]);
    return data["@graph"] ?? [data];
  });
}

test("the title and description are plain and say who and what", () => {
  const title = html.match(/<title>([^<]*)<\/title>/)?.[1] ?? "";
  assert.ok(title.length >= 20 && title.length <= 65, `title length ${title.length}: ${title}`);
  assert.match(title, /Prathamesh Kulkarni/);

  const desc = meta("name", "description");
  assert.ok(desc, "no meta description");
  assert.ok(desc.length >= 50 && desc.length <= 165, `description length ${desc.length}`);
  // no marketing words — the owner's rule for this site
  for (const buzz of ["cutting-edge", "synergy", "passionate", "leverage", "seamless", "world-class", "revolutionary"]) {
    assert.ok(!desc.toLowerCase().includes(buzz), `buzzword in description: ${buzz}`);
  }
});

test("the canonical URL is the Pages URL, not the domain root", () => {
  const canonical = html.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
  assert.equal(canonical, SITE_URL);
});

test("Open Graph and Twitter card tags are all present and agree", () => {
  assert.equal(meta("property", "og:type"), "website");
  assert.equal(meta("property", "og:title"), html.match(/<title>([^<]*)<\/title>/)[1]);
  assert.ok(meta("property", "og:description")?.length > 40);
  assert.equal(meta("property", "og:image"), OG_IMAGE);
  assert.equal(meta("property", "og:image:width"), "1200");
  assert.equal(meta("property", "og:image:height"), "630");

  assert.equal(meta("name", "twitter:card"), "summary_large_image");
  assert.equal(meta("name", "twitter:image"), OG_IMAGE);
});

test("the share card exists and is a real 1200x630 PNG", () => {
  const png = join(ROOT, "public", "og.png");
  assert.ok(existsSync(png), "public/og.png is missing");
  const buf = readFileSync(png);
  assert.equal(buf.subarray(0, 8).toString("hex"), "89504e470d0a1a0a", "not a PNG");
  // the IHDR chunk carries the dimensions, big-endian, at bytes 16..24
  assert.equal(buf.readUInt32BE(16), 1200);
  assert.equal(buf.readUInt32BE(20), 630);
  assert.ok(buf.length > 20_000, "the card looks empty");
});

test("the JSON-LD describes the person and the source code", () => {
  const graph = jsonLd();
  const person = graph.find((n) => n["@type"] === "Person");
  const source = graph.find((n) => n["@type"] === "SoftwareSourceCode");

  assert.ok(person, "no Person node");
  assert.equal(person.name, "Prathamesh Kulkarni");
  assert.equal(person.jobTitle, "Software Engineer");
  assert.equal(person.address["@type"], "PostalAddress");
  assert.equal(person.address.addressLocality, "PCMC, Pune");

  // sameAs links must be ones the repo already publishes (src/ui/readMode.js)
  const links = readFileSync(join(ROOT, "src", "ui", "readMode.js"), "utf8");
  for (const url of person.sameAs) {
    assert.ok(links.includes(url), `sameAs link not found in readMode.js LINKS: ${url}`);
  }
  assert.ok(person.sameAs.includes("https://github.com/PrathameshKulkarni2k4"));

  assert.ok(source, "no SoftwareSourceCode node");
  assert.equal(source.name, "portfolio-3d");
  assert.equal(source.codeRepository, "https://github.com/PrathameshKulkarni2k4/portfolio-3d");
  assert.equal(source.programmingLanguage, "JavaScript");
  assert.equal(source.author["@id"], person["@id"]);
});

test("robots.txt allows everything and points at the sitemap", () => {
  const robots = readFileSync(join(ROOT, "public", "robots.txt"), "utf8");
  assert.match(robots, /^User-agent: \*$/m);
  assert.match(robots, /^Allow: \/$/m);
  assert.ok(!/^Disallow:/m.test(robots), "nothing should be blocked");
  assert.match(robots, new RegExp(`^Sitemap: ${SITE_URL.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}sitemap\\.xml$`, "m"));
});

test("the sitemap lists the one document, and only it", () => {
  const xml = buildSitemap({ lastmod: "2026-01-01" });
  assert.match(xml, /^<\?xml version="1\.0" encoding="UTF-8"\?>/);
  assert.match(xml, /<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">/);
  assert.match(xml, new RegExp(`<loc>${SITE_URL.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}</loc>`));
  assert.match(xml, /<lastmod>2026-01-01<\/lastmod>/);

  // ?read is a query on this same document (src/ui/readMode.js reads
  // location.search), so it is not a second URL and must not be listed
  assert.equal(xml.match(/<loc>/g).length, 1);
  assert.ok(!xml.includes("?read"));
  assert.ok(readFileSync(join(ROOT, "src", "ui", "readMode.js"), "utf8").includes('has("read")'));
});

test("the build writes the sitemap and the robots file into dist", (t) => {
  // dist/ only exists after `npm run build`. On a bare checkout there is
  // nothing to check, so skip — and say so, instead of passing silently.
  const dist = join(ROOT, "dist");
  if (!existsSync(join(dist, "index.html"))) {
    t.skip("dist/ is not built — run `npm run build` first");
    return;
  }
  // A stale dist/ from an earlier build would test the old output, not this
  // checkout: skip rather than assert against someone else's build.
  const built = statSync(join(dist, "index.html")).mtimeMs;
  for (const src of ["index.html", join("scripts", "sitemap.mjs")]) {
    if (statSync(join(ROOT, src)).mtimeMs > built) {
      t.skip(`dist/ is older than ${src} — run \`npm run build\` first`);
      return;
    }
  }

  assert.ok(existsSync(join(dist, "sitemap.xml")), "dist/sitemap.xml is missing");
  assert.ok(existsSync(join(dist, "robots.txt")), "dist/robots.txt is missing");
  assert.ok(existsSync(join(dist, "og.png")), "dist/og.png is missing");
  assert.match(readFileSync(join(dist, "sitemap.xml"), "utf8"), new RegExp(SITE_URL.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
});

test("no analytics or third-party script was added", () => {
  const scripts = [...html.matchAll(/<script[^>]*\ssrc="([^"]+)"/g)].map((m) => m[1]);
  for (const src of scripts) {
    assert.ok(!/^https?:/.test(src), `third-party script: ${src}`);
  }
  for (const bad of ["googletagmanager", "google-analytics", "gtag(", "plausible", "umami", "clarity.ms", "posthog", "hotjar"]) {
    assert.ok(!html.toLowerCase().includes(bad), `analytics found in index.html: ${bad}`);
  }
});
