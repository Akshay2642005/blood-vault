# Vault site

Marketing and documentation site for Vault, built with Astro and Starlight.
Deployed to Cloudflare Pages at https://blood-vault.pages.dev.

## Commands

Run from `site/`:

```sh
npm ci
npm run dev
npm run check
npm run build
npm run preview
```

`npm run build` runs `scripts/prepare.mjs` first. It:
- copies the repository root `install.sh` to `public/install.sh` and hashes it;
- fetches the repository's GitHub releases (tag, date, assets, asset digests and
  rendered release notes) into `src/data/releases.json` for the artifacts,
  landing, install, footer and `llms.txt` pages (with the committed snapshot as
  an offline fallback);
- parses the repository root `CHANGELOG.md` into `src/data/changelog.json` for
  the changelog page;
- regenerates the brand PNGs (`apple-touch-icon.png`, `icon-512.png`, `og.png`)
  from the SVG marks and OpenMono fonts under `public/`.

Updating `CHANGELOG.md`, `install.sh` or publishing a new GitHub release is
enough to refresh the site on the next build. Both `public/install.sh` and the
generated PNGs are built artifacts; the PNGs are committed so the site can be
deployed without rebuilding them, while `public/install.sh` is ignored.

## Layout

- `src/pages/` — landing page, install guide, artifacts, changelog, roadmap and `llms.txt`.
- `src/content/docs/docs/` — Starlight documentation pages. The manual sidebar
  lives in `astro.config.mjs`; add a page there when adding docs.
- `src/layouts/SiteLayout.astro` — shared marketing layout, fonts, metadata and
  sound toggle.
- `src/components/SealArtifact.astro` — hand-drawn hero safe illustration.
- `src/components/SiteFooter.astro` — shared footer.
- `src/styles/global.css` — landing, install, artifacts and changelog styles.
- `src/styles/starlight.css` — documentation styling for Starlight.
- `src/scripts/site.ts` — opt-in sound, copy buttons, tabs, sealing stepper,
  command film, architecture node selection and hero replay.
- `functions/_lib.ts`, `functions/install.ts`, `functions/install.sh.ts` —
  Cloudflare Pages Functions. `/install` returns the HTML install guide to
  browsers (`Accept: text/html`) and the raw shell script to curl and other
  clients. `/install.sh` always returns the raw script.
- `public/fonts/` — OpenMono woff2 files and license.
- `public/brand/` — original Vault mark, lockup, icons and social card.
- `public/_headers` — security headers, including the Pagefind-compatible CSP.
- `scripts/prepare.mjs` — build-time installer copy and PNG generation.

## Deploy

The Cloudflare Pages project is `blood-vault`. `functions/` is deployed with the
bucket using wrangler; `astro build` does not bundle Pages Functions.

```sh
npm run check
npm run build
WRANGLER_HIDE_BANNER=true npx --yes wrangler@4 pages deploy dist \
  --project-name blood-vault --branch main
```

The site is an independent npm project and is excluded from the Blood workspace
and its CI change detection.
