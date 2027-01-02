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
    rollupOptions: {
      input: { index: "index.html", read: "src/ui/readMode.js" },
    },
  },
  plugins: [sitemap()],
});
