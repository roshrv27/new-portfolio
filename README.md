# Ravi Roshan — Portfolio v2

A second, independent portfolio for Ravi Roshan: a quality engineering consultant at **Hitachi Digital Services** (formerly GlobalLogic), leading a team of 14 SDETs across Playwright + AI automation and legacy-to-cloud integration assurance.

This version uses a sharper engineering-dossier design — deep ink, signal lime, editorial typography and technical annotations — instead of the warm sunset palette of the first portfolio.

**Live URL:** `https://roshrv.pages.dev`

## Stack

Plain HTML, CSS and JavaScript. No framework, no build step, no dependencies.

## Preview locally

```bash
cd new-portfolio
python3 -m http.server 8000
```

Open `http://localhost:8000`. Serve over HTTP rather than opening `index.html` directly so theme storage and asset paths behave normally.

## Structure

- `index.html` — page content, case-study dialogs, contact form
- `styles.css` — design system, dark/light themes and responsive layouts
- `script.js` — theme persistence, mobile navigation, scroll effects, filters and dialogs
- `portrait.jpg` — portrait photo, cropped to 4:3 at 1200×900
- `og-image.jpg` — 1200×630 social sharing card
- `favicon.svg` — site icon
- `404.html` — custom not-found page
- `robots.txt` — crawler rules and sitemap reference
- `sitemap.xml` — single-page sitemap

## Content conventions

- Copy uses **UK English** throughout: *programme*, *judgement*, *behaviour*, *generalised*, *summarising*.
- Team members are referred to as **SDETs** (software development engineers in test); numbers are written consistently (for example, `14 SDETs`, `6 SDETs`, `12+ years`).
- The current seat names **Hitachi Digital Services** in green, with `(formerly GlobalLogic)` in muted text.
- Social sharing uses a dedicated `og-image.jpg` with matching Open Graph and Twitter card metadata.

## Portrait

Replace `portrait.jpg` with your own photo, keeping the same filename so no code changes are needed. A landscape **4:3** image at **1200×900** or larger works best. The face should sit slightly above centre because the hero portrait is cropped with `object-fit: cover`.

## Deploy on Cloudflare Pages

The site is live at `https://roshrv.pages.dev`, served by the Cloudflare Pages project `roshrv`. Automatic Git deployments are enabled: every push to `main` triggers a new build and deploy.

Only committed and pushed changes trigger a deployment. Local edits, or files changed in the Cloudflare dashboard, do not update the site automatically.

### Dashboard fallback

If automatic deployment is unavailable, open **Workers & Pages → `roshrv` → Create deployment**, upload the deployable files or a zip containing them, and deploy.

The deployable files are:

- `index.html`
- `404.html`
- `styles.css`
- `script.js`
- `portrait.jpg`
- `og-image.jpg`
- `favicon.svg`
- `robots.txt`
- `sitemap.xml`

Repository-only files such as `README.md` and `.gitignore` should not be uploaded.

### Wrangler

```bash
npx wrangler login
npx wrangler pages deploy . --project-name roshrv
```

### Git-connected setup

If you reconnect the project to Git instead, use:

1. Production branch: `main`
2. Framework preset: **None**
3. Build command: `exit 0`
4. Build output directory: `/`

If you choose a different project name, update the canonical, Open Graph, Twitter, sitemap and robots URLs to match.
