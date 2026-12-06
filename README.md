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
- `portrait.jpg` — portrait image (currently a placeholder)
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

The site is served by the Cloudflare Pages project at `https://roshrv.pages.dev` and redeploys automatically when `main` is pushed.

To connect it from scratch:

1. Open **Workers & Pages → Create → Pages → Connect to Git**.
2. Select `roshrv27/new-portfolio`.
3. Project name: `roshrv` (this gives `https://roshrv.pages.dev`).
4. Production branch: `main`.
5. Framework preset: **None**.
6. Build command: `exit 0`.
7. Build output directory: `/`.
8. Deploy.

If the repository does not appear, grant Cloudflare access to it under **GitHub → Settings → Applications → Cloudflare Pages**.

If you choose a different project name, update the canonical, Open Graph, Twitter, sitemap and robots URLs to match.
