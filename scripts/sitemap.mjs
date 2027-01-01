// ---------------------------------------------------------------------------
// The sitemap, built at build time.
//
// One document: the whole site is index.html. "Read mode" is not a second page
// — it is the same document opened with a query string (?read), which
// src/ui/readMode.js checks on load. Search engines index query strings only
// when they point at different content served by the same URL path, so the
// sitemap lists the plain URL and nothing else.
//
// Nothing here imports Vite, so test/seo.test.js can call buildSitemap()
// directly.
// ---------------------------------------------------------------------------

export const SITE_URL = "https://prathameshkulkarni2k4.github.io/portfolio-3d/";

// public/robots.txt is written by hand and points at ${SITE_URL}sitemap.xml;
// test/seo.test.js checks the two agree.

function esc(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/**
 * @param {{ siteUrl?: string, lastmod?: string, priority?: string }} [opts]
 * @returns {string} the sitemap.xml document
 */
export function buildSitemap(opts = {}) {
  const siteUrl = opts.siteUrl ?? SITE_URL;
  const lastmod = opts.lastmod ?? new Date().toISOString().slice(0, 10);
  const priority = opts.priority ?? "1.0";
  return (
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    `  <url>\n` +
    `    <loc>${esc(siteUrl)}</loc>\n` +
    `    <lastmod>${esc(lastmod)}</lastmod>\n` +
    `    <changefreq>monthly</changefreq>\n` +
    `    <priority>${esc(priority)}</priority>\n` +
    `  </url>\n` +
    `</urlset>\n`
  );
}
