# The title said "Doomsday 3D Portfolio"

*Milestone M5 — the SEO block, the share card and the sitemap.*

I pasted my own link into a chat and got a grey box: no title worth reading, no
image. That is what a recruiter sees too.

## What broke

The title was "Prathamesh Kulkarni — Doomsday 3D Portfolio", which reads as a
game name to someone who has never heard of the project. No meta description, no
canonical URL, no Open Graph tags, no share image, no `robots.txt`, no sitemap.
Everything the page said about itself was drawn inside a WebGL canvas, and a
crawler does not run three.js.

## Why it got out

Because I was building a game, and the game worked. The one piece of the page a
crawler or a chat app reads is the `<head>`, and I had not opened it in weeks.

## The fix

A plain title — "Prathamesh Kulkarni — a 3D portfolio you can walk through" —
and a two-sentence description of what you do and what it is built with. A
canonical URL. Open Graph and Twitter tags, with a 1200×630 share card drawn
once by `scripts/make-og.py` in the site's own four colours. Two JSON-LD blocks,
`Person` and `SoftwareSourceCode`. `robots.txt` points at a sitemap a Vite
plugin writes to `dist/sitemap.xml` at build time, dated with the build date so
`lastmod` cannot go stale. No analytics, no third-party script, no new
dependency.

One trap: the site is served from a sub-path (`/portfolio-3d/`), so `/og.png`
resolves to the domain root and 404s. `og:image`, `canonical`, `og:url` and the
JSON-LD `@id`s are absolute URLs that include the sub-path; `<link
rel="image_src" href="./og.png">` stays relative, because that tag is read in
the page's own context. And `?read` is a query on the same document, so the
sitemap lists one URL, not two.

## The guard

`test/seo.test.js`, nine cases: the title and description say who and what, the
canonical is the Pages URL and not the domain root, the Open Graph and Twitter
tags agree, `og.png` is a real 1200×630 PNG, the JSON-LD describes the person
and the source, `robots.txt` points at the sitemap, the sitemap lists one
document and only it, the build writes both files into `dist`, and no analytics
or third-party script was added. Delete a tag and the suite goes red before the
link preview does.

The live game: <https://prathameshkulkarni2k4.github.io/portfolio-3d/> ·
Source: <https://github.com/PrathameshKulkarni2k4/portfolio-3d>
