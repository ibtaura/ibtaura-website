# Site overview

## Hosting
- **Cloudflare Workers static assets** serve the repo folder (`assets.directory: "."`).
- **Worker for `/api/*` only (since 2026-12-23):** `wrangler.jsonc` has `main: worker/index.js` and `assets.run_worker_first: ["/api/*"]`, so only `/api/*` runs the Worker and every page and file is served as before. `POST /api/waitlist` saves the `/clarus` waitlist form to the D1 database `clarus-waitlist` (binding `DB`; the Worker creates the `waitlist` table on first use). `worker/` and `.wrangler/` are in `.assetsignore`. Test locally with `npx wrangler@4 dev --local`; read rows with `npx wrangler d1 execute clarus-waitlist --remote --command "select * from waitlist"` (needs Cloudflare access).
- **Clean URLs:** `/x` serves `x.html`; `/x.html` gets a 307 to `/x`; `/dir/x` serves `dir/x.html`. A root `articles.html` and an `articles/` folder coexist: `/articles` is the hub and `/articles/<slug>` is a page.
- **Not served:** `.assetsignore` keeps `scripts/`, `memory/`, `CLAUDE.md`, `.claude/` and the config files off the site.
- **Redirects:** `_redirects` uses Cloudflare syntax (`/old /new 301`), with up to 2000 static rules.
- **Search Console:** Google Search Console is verified with `googlee2edd652a19f60b8.html`, which must stay at the root.
- **Domain status (2026-11-18):** `http://` and `www.` serve 200 instead of redirecting to `https://adarna.us`. Fix that in the Cloudflare dashboard.

## Layout (since 2026-11-18)
| Path | URL | Contents |
|---|---|---|
| root `*.html` | `/`, `/about`, ... | Hub pages: index, about, careers, contact, data-room, kickstarter, clarus-health (the product page), articles, newsroom, papers, and 404 (noindex; it needs `not_found_handling: "404-page"` in the deploy config) |
| `burnout.html`, `focus.html` | `/burnout`, `/focus` | Ranking landing pages ("burnout wearable", "productivity wearable"), with FAQPage JSON-LD; linked from the footer, home, /clarus-health and 11 articles |
| `press.html` | `/press` | Press kit: company facts, boilerplates, downloadable logo, photo and screenshots, founders, contact |
| `d14a90c85744ce4066fb28a6b92a30a6.txt` | root | IndexNow key file (Bing, Yandex, ChatGPT search). Keep it served; `scripts/indexnow.py` uses it |
| `clarus-health/desktop.html` | `/clarus-health/desktop` | Clarus Health Desktop (Mac app) |
| `clarus-health/iphone.html` | `/clarus-health/iphone` | Clarus Health for iPhone (rows of framed iPhone screens and designed cards; images in `assets/images/iphone/`) |
| `articles/<slug>.html` | `/articles/<slug>` | 65 Health Library articles |
| `newsroom/2026-MM.html` | `/newsroom/2026-MM` | Monthly company updates |
| `papers/<slug>.html` | `/papers/<slug>` | Evidence-graded research reviews (generated) |
| `legal/<name>.html` | `/legal/<name>` | 14 policies |
| `internal/internal-app.html` | `/internal/internal-app` | Unlisted download page for the team's desktop app (noindex, not in the sitemap). The onboarding form and its admin viewer were removed on 2026-11-18 because the admin password leaked. |
| `assets/css/` | | `style.css` (global), plus page-group sheets (`articles`, `legal`, `papers`, `newsroom`, `dataroom`, `clarus`, `careers-contact`, `about`) |
| `assets/js/` | | `main.js`, `mobile-nav.js` (holds the nav links), `consent.js`, `analytics-config.js` |
| `assets/images/<topic>/` | | Lowercase-kebab file names: articles, brand, company, desktop, hardware, icons, internal, mobile, newsroom/2026-MM, product, team |
| `assets/docs/{newsroom,kickstarter,company}/` | | PDFs and zips (blocked in robots.txt) |
| `assets/papers/<slug>/` | | Paper PDFs and figures |
| `scripts/` | | `build-papers.py` (LaTeX to paper pages; its sources live off-repo), `build-search-index.py`, `seo_audit.py` |

## Infrastructure files
- `_headers`: CSS and JS cached for a year (immutable), images for 30 days, `X-Robots-Tag: noindex` on `/assets/docs/*` and `/assets/papers/*`, and basic security headers. No HSTS or CSP yet.
- **Cache-busting:** every CSS and JS link carries `?v=N`. Bump N on every page when a file changes, or visitors keep the old file for a year.
- `scripts/build-sitemap.py --write` regenerates `sitemap.xml` from git dates. A page's date is its newest commit that wasn't site-wide (40+ pages); put `[sitewide]` in the subject line of a styling or nav commit that touches fewer pages, or `[content]` in a big commit that really changes each page. Run it after committing page changes, then `scripts/build-search-index.py`, which reads the sitemap.
- `scripts/check_links.py` checks links, JSON-LD, redirects and the sitemap, and exits 1 on problems.

## Conventions
- **Every page has:** a canonical tag (`https://adarna.us/<clean-path>`), a meta description, OG and Twitter tags, and JSON-LD (Organization, BreadcrumbList; Article or ScholarlyArticle where relevant).
- **Breadcrumbs:** Home > Health Library > article, Home > Newsroom > month, Home > Papers > paper.
- **Stylesheet links:** carry a `?v=N` cache-buster. Bump N whenever the file changes.
