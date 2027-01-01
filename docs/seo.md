# SEO, link previews and the share card

What a crawler or a chat app sees before it runs the game. Everything here is
static: no analytics, no third-party script, no new dependency.

## What was added

| Where | What | Why |
| --- | --- | --- |
| `index.html` `<head>` | `<title>`, meta description | The old title was "Prathamesh Kulkarni — Doomsday 3D Portfolio", which reads as a game name to someone who has never heard of the project. The new one says who it is and what it is. The description is two plain sentences: what you do, what you read, what it is built with. |
| `index.html` | `<link rel="canonical">` | The site is reachable as `/portfolio-3d/`, `/portfolio-3d/index.html` and with a trailing `?read`. One canonical URL keeps the three from competing. |
| `index.html` | Open Graph + Twitter card tags | Link previews. `og:image` is the share card below, declared at 1200×630 so previews reserve the right space. |
| `index.html` | two JSON-LD blocks (`Person`, `SoftwareSourceCode`) | A crawler can read who this is, where they are, and that this page is the source of a JavaScript repository on GitHub — without executing three.js. |
| `public/robots.txt` | allow all, point at the sitemap | Nothing here should be hidden; the sitemap line is how a crawler finds the one URL. |
| `scripts/sitemap.mjs` + a plugin in `vite.config.js` | `dist/sitemap.xml`, written at build time | The date is the build date, so `lastmod` never goes stale. |
| `public/og.png` | the 1200×630 share card | Drawn once by `scripts/make-og.py` and committed. |
| `test/seo.test.js` | 9 tests | Each of the above fails loudly if it is deleted or drifts. |

## The sub-path

The site is served from `https://prathameshkulkarni2k4.github.io/portfolio-3d/`,
so nothing can be written as `/og.png` or `/sitemap.xml` — that would resolve to
the domain root and 404. Two rules follow:

- **`og:image`, `canonical`, `og:url`, the JSON-LD `@id`s and the robots
  `Sitemap:` line are absolute URLs** that include `/portfolio-3d/`. They have
  to be: Open Graph and the sitemap protocol both require absolute URLs — a
  relative `og:image` is resolved by some scrapers against the wrong base and
  silently produces no preview.
- **`<link rel="image_src" href="./og.png">` is relative**, because that tag is
  read in the page's own context. `vite.config.js` keeps `base: "./"`, so every
  other asset in the built page stays relative too.

## `?read` is a query, not a page

`src/ui/readMode.js` opens the text-first Read mode with
`new URLSearchParams(window.location.search).has("read")`. It is the same
document, the same URL path, the same `index.html` — just a different view of
it. So the sitemap lists **one** URL, the plain `/portfolio-3d/`, and
`test/seo.test.js` asserts both that there is exactly one `<loc>` and that
`readMode.js` still reads `?read` from `location.search`. If Read mode ever
becomes its own document (`read.html`), that test fails and the sitemap gains a
second entry.

## The share card

`public/og.png`, 1200×630, PNG. Dark background `#05060a` with the amber
`#ffb347` and sky `#38bdf8` glows, ink `#f1f5f9`, muted `#94a3b8` — the same
four colours as the top of `src/style.css`. It carries the eyebrow
"DOOMSDAY · 3D PORTFOLIO", the name, one line ("A 3D game you walk through to
read my work."), and the site address.

Regenerate it after a wording change:

```bash
python3 scripts/make-og.py     # needs Pillow and DejaVu Sans
```

Pillow is not a project dependency and the script is not run by `npm run build`
or by CI — the PNG is committed, so the build stays free of Python. The script
is in the repo only so the card is reproducible rather than a mystery binary.

## The JSON-LD, and where its facts come from

- `Person` — name, `jobTitle` "Software Engineer", `address` as a
  `PostalAddress` with locality "PCMC, Pune", region Maharashtra, country IN;
  `worksFor` Xperate, Pune; `alumniOf` DKTE, Ichalkaranji; `email`. These are
  the facts already stated in `src/ui/readMode.js` (`PROFILE`) and
  `RECRUITER.md`.
- `sameAs` — the four links already published in `readMode.js` `LINKS`
  (GitHub, LinkedIn, LeetCode, the classic portfolio). The test reads
  `readMode.js` and checks each one is really there, so a link cannot be
  invented in the JSON-LD and go unnoticed.
- `SoftwareSourceCode` — `name` "portfolio-3d", `codeRepository` the GitHub
  repo URL, `programmingLanguage` "JavaScript", `author` pointing back at the
  `Person` node by `@id`.

## What was deliberately not added

- **No analytics** and no third-party script of any kind. `test/seo.test.js`
  fails if a `<script src="https://...">` or a known analytics host appears.
- **No dependency.** The sitemap is 30 lines of our own code in
  `scripts/sitemap.mjs` rather than a Vite sitemap plugin; the card is a
  committed PNG rather than a build step.
- **No `Disallow`** in robots.txt, and no `noindex` anywhere.
- **No `?read` entry** in the sitemap — see above.
