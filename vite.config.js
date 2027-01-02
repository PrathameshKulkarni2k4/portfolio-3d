import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { defineConfig } from "vite";

import { buildSitemap } from "./scripts/sitemap.mjs";

// Writes dist/sitemap.xml after the bundle is on disk. The date is the build
// date, so `lastmod` is always truthful without anyone editing a file by hand.
// See docs/seo.md.
function sitemap() {
  let outDir = "dist";
  return {
    name: "sitemap",
    apply: "build",
    configResolved(config) {
      outDir = config.build.outDir;
    },
    closeBundle() {
      writeFileSync(join(outDir, "sitemap.xml"), buildSitemap(), "utf8");
    },
  };
}

export default defineConfig({
  base: "./",
  build: {
    target: "esnext",
    // M8: Read the CV is its own entry, so its text paints before the 3D bundle.
    // Vite folds every module script in index.html into the one html chunk, so
    // the second <script> in the markup is not enough on its own: naming
    // readMode.js as an input is what makes it a separate chunk (assets/read-*.js,
    // ~5 kB gzip) that the page modulepreloads alongside the 970 kB game bundle
    // and runs without waiting for it.
    rollupOptions: {
      input: { index: "index.html", read: "src/ui/readMode.js" },
    },
  },
  plugins: [sitemap()],
});
