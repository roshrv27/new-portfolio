# Ravi Roshan — Portfolio v2

A second, independent portfolio for Ravi Roshan: a quality engineering consultant at **Hitachi Digital Services** (formerly GlobalLogic), leading a 14-person team across Playwright + AI automation and legacy-to-cloud integration assurance.

This version uses a sharper engineering-dossier design — deep ink, signal lime, editorial typography and technical annotations — instead of the warm sunset palette of the first portfolio.

**Target URL:** `https://raviroshan-v2.pages.dev` once the Cloudflare Pages project is connected.

## Stack

Plain HTML, CSS and JavaScript. No framework, no build step, no dependencies.

## Preview locally

```bash
cd new-portfolio
python3 -m http.server 8000
```

Open `http://localhost:8000`. Serve over HTTP rather than opening `index.html` directly so the theme storage and asset paths behave normally.

## Structure

- `index.html` — page content, case-study dialogs, contact form
- `styles.css` — design system, dark/light themes and responsive layouts
- `script.js` — theme persistence, mobile navigation, scroll effects, filters and dialogs
- `portrait.jpg` — portrait image (currently a placeholder)
- `favicon.svg` — site icon
- `404.html` — custom not-found page
- `robots.txt` — crawler rules and sitemap reference
- `sitemap.xml` — single-page sitemap

## Portrait

Replace `portrait.jpg` with your own photo, keeping the same filename so no code changes are needed. A landscape **4:3** image at **1200×900** or larger works best. The face should sit slightly above centre because the hero portrait is cropped with `object-fit: cover`.

## Deploy on Cloudflare Pages

1. Open **Workers & Pages → Create → Pages → Connect to Git**.
2. Select `roshrv27/new-portfolio`.
3. Project name: `raviroshan-v2` (this gives `https://raviroshan-v2.pages.dev`).
4. Production branch: `main`.
5. Framework preset: **None**.
6. Build command: `exit 0`.
7. Build output directory: `/`.
8. Deploy.

If the repository does not appear, grant Cloudflare access to it under **GitHub → Settings → Applications → Cloudflare Pages**.

> **Name note:** `new-portfolio.pages.dev` is already used by an unrelated site. Use the project name `raviroshan-v2` — or, if you choose another name, update the canonical, Open Graph, sitemap and robots URLs to match.

The site has no build tooling, so any push to `main` can redeploy the static files directly.
