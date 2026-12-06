# Ravi Roshan — Portfolio

**Live:** https://raviroshan.pages.dev

Personal portfolio for Ravi Roshan, Senior Test Engineer & Automation Lead.

A hand-built static site with no framework, build step, or external assets beyond Google Fonts.

## Run locally

```bash
python3 -m http.server 8000
```

Open `http://localhost:8000`.

## Structure

- `index.html` — page content, project artwork, and case-study dialogs
- `styles.css` — layout, sunset palette, themes, and responsive styles
- `script.js` — theme persistence, mobile navigation, clock, filters, dialogs, and contact form
- `portrait.jpg` — portrait image (currently a sunset monogram placeholder)
- `favicon.svg` — site icon
- `404.html` — custom not-found page
- `robots.txt` — crawler rules and sitemap reference
- `sitemap.xml` — single-page sitemap

## Portrait

Replace `portrait.jpg` with your own photo, keeping the same filename so no code changes are needed. A landscape **4:3** image at **1200×900** or larger works best; the face should sit slightly above center because the image is cropped with `object-fit: cover`.

## Deploy

The site is live on Cloudflare Pages at **https://raviroshan.pages.dev**.

- Project name: `raviroshan`
- Production branch: `main`
- Framework preset: **None**
- Build command: `exit 0`
- Build output directory: `/`

If the project is connected to GitHub, every push to `main` redeploys automatically.
