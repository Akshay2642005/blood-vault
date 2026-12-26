import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const siteRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const repoRoot = resolve(siteRoot, "..");
const publicDir = resolve(siteRoot, "public");
const brandDir = resolve(publicDir, "brand");
const dataDir = resolve(siteRoot, "src/data");
const releasesFile = resolve(dataDir, "releases.json");
const REPO = "Akshay2642005/vault";

await mkdir(brandDir, { recursive: true });

// The download endpoint always serves the repository's installer.
const installScript = await readFile(resolve(repoRoot, "install.sh"));
await writeFile(resolve(publicDir, "install.sh"), installScript);
const installScriptSha256 = createHash("sha256").update(installScript).digest("hex");

await mkdir(dataDir, { recursive: true });

async function loadReleases() {
  let cached = null;
  try {
    cached = JSON.parse(await readFile(releasesFile, "utf8"));
  } catch {}

  const headers = {
    "User-Agent": "blood-vault-site",
    Accept: "application/vnd.github.html+json",
  };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;

  try {
    const res = await fetch(`https://api.github.com/repos/${REPO}/releases?per_page=20`, { headers });
    if (!res.ok) throw new Error(`GitHub API ${res.status}`);
    const raw = await res.json();
    if (!Array.isArray(raw) || raw.length === 0) throw new Error("GitHub returned no releases");
    const releases = raw
      .filter((release) => !release.draft)
      .map((release) => {
        const tag = String(release.tag_name ?? "");
        const assets = (release.assets ?? [])
          .map((asset) => ({
            name: asset.name,
            size: asset.size ?? 0,
            sha256: typeof asset.digest === "string" && asset.digest.startsWith("sha256:")
              ? asset.digest.slice("sha256:".length)
              : null,
            downloadUrl: asset.browser_download_url,
          }))
          .sort((a, b) => a.name.localeCompare(b.name));
        const publishedAt = release.published_at ?? release.created_at ?? "";
        return {
          tag,
          version: tag.replace(/^v/, ""),
          name: release.name || `blood-vault ${tag}`,
          publishedAt,
          date: publishedAt.slice(0, 10),
          htmlUrl: release.html_url,
          prerelease: Boolean(release.prerelease),
          bodyHtml: (release.body_html ?? "").replaceAll("Akshay2642005/blood-vault", "Akshay2642005/vault"),
          assets,
        };
      });
    const latest = releases.find((release) => !release.prerelease) ?? releases[0];
    const data = { latest, releases, installScriptSha256 };
    await writeFile(releasesFile, `${JSON.stringify(data, null, 2)}\n`);
    console.log(`Synced release metadata: ${latest.tag} (${releases.length} release${releases.length === 1 ? "" : "s"}).`);
    return data;
  } catch (error) {
    if (cached?.latest) {
      console.warn(`Release sync failed (${error.message}); using cached ${cached.latest.tag} metadata.`);
      if (cached.installScriptSha256 !== installScriptSha256) {
        cached.installScriptSha256 = installScriptSha256;
        await writeFile(releasesFile, `${JSON.stringify(cached, null, 2)}\n`);
      }
      return cached;
    }
    throw new Error(`Release sync failed (${error.message}) and no cached ${releasesFile} exists.`);
  }
}

const releaseData = await loadReleases();
const latestTag = releaseData.latest.tag;

function renderInline(text) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>");
}

function parseChangelog(markdown) {
  const intro = [];
  const releases = [];
  let current = null;
  let section = null;
  for (const rawLine of markdown.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("# ")) continue;
    if (line.startsWith("## ")) {
      const match = line.slice(3).match(/^\[?([^\]\s]+)\]?(?:\s+[-–—]\s+(.+))?$/);
      if (!match) continue;
      const tag = match[1];
      current = {
        tag,
        version: tag.replace(/^v/, ""),
        date: match[2] ?? "",
        summaryLines: [],
        sections: [],
      };
      releases.push(current);
      section = null;
      continue;
    }
    if (!current) {
      intro.push(line);
      continue;
    }
    if (line.startsWith("### ")) {
      section = { heading: line.slice(4).trim(), items: [] };
      current.sections.push(section);
      continue;
    }
    if (section && line.startsWith("- ")) {
      section.items.push(renderInline(line.slice(2).trim()));
      continue;
    }
    if (!section) current.summaryLines.push(line);
  }
  return {
    intro: intro.join(" "),
    releases: releases.map((release, index) => ({
      tag: release.tag,
      version: release.version,
      date: release.date,
      label: index === releases.length - 1 ? "first release" : "",
      summaryHtml: renderInline(release.summaryLines.join(" ")),
      sections: release.sections.map((entry) => ({
        heading: entry.heading,
        itemsHtml: entry.items,
      })),
    })),
  };
}

const changelogSource = await readFile(resolve(repoRoot, "CHANGELOG.md"), "utf8");
const changelogData = parseChangelog(changelogSource);
if (!changelogData.releases.length) throw new Error("CHANGELOG.md has no release entries");
await writeFile(resolve(dataDir, "changelog.json"), `${JSON.stringify(changelogData, null, 2)}\n`);

const mark = await readFile(resolve(brandDir, "mark.svg"), "utf8");
const lockup = await readFile(resolve(brandDir, "lockup.svg"), "utf8");
const fontRegular = await readFile(resolve(publicDir, "fonts/openmono-latin-regular.woff2")).then((b) => b.toString("base64"));
const fontMedium = await readFile(resolve(publicDir, "fonts/openmono-latin-medium.woff2")).then((b) => b.toString("base64"));
const fontSemibold = await readFile(resolve(publicDir, "fonts/openmono-latin-semibold.woff2")).then((b) => b.toString("base64"));

const dataUri = (buf) => `data:image/svg+xml;base64,${Buffer.from(buf).toString("base64")}`;
const markUri = dataUri(mark);
const lockupUri = dataUri(lockup);

const fontFaces = `
  @font-face { font-family: "OpenMono"; src: url(data:font/woff2;base64,${fontRegular}) format("woff2"); font-weight: 400; }
  @font-face { font-family: "OpenMono"; src: url(data:font/woff2;base64,${fontMedium}) format("woff2"); font-weight: 500; }
  @font-face { font-family: "OpenMono"; src: url(data:font/woff2;base64,${fontSemibold}) format("woff2"); font-weight: 600; }
`;

async function renderPng(svg, width, height, out) {
  await sharp(Buffer.from(svg))
    .resize(width, height)
    .flatten({ background: "#0a0a0a" })
    .png({ compressionLevel: 9 })
    .toFile(out);
}

const touchSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="180" height="180" viewBox="0 0 180 180">
  <rect width="180" height="180" fill="#0a0a0a"/>
  <image href="${markUri}" x="38" y="36" width="104" height="108"/>
</svg>`;

const iconSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <rect width="512" height="512" fill="#0a0a0a"/>
  <image href="${markUri}" x="112" y="104" width="288" height="300"/>
</svg>`;

const ogSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="#0a0a0a"/>
  <style>${fontFaces}</style>
  <image href="${lockupUri}" x="84" y="72" width="540" height="138"/>
  <text x="84" y="322" fill="#ffffff" font-family="OpenMono, ui-monospace, monospace" font-size="56" font-weight="500" letter-spacing="-1.5">Secrets stay local.</text>
  <text x="84" y="398" fill="#8a8a8a" font-family="OpenMono, ui-monospace, monospace" font-size="56" font-weight="400" letter-spacing="-1.5">Blood keeps them honest.</text>
  <text x="84" y="552" fill="#686868" font-family="OpenMono, ui-monospace, monospace" font-size="21" font-weight="400" letter-spacing="3">LOCAL-FIRST SECRETS · SQLITE · WRITTEN IN BLOOD · ${latestTag}</text>
  <text x="84" y="584" fill="#dc1f3a" font-family="OpenMono, ui-monospace, monospace" font-size="21" font-weight="500" letter-spacing="2">blood-vault.pages.dev</text>
  <image href="${markUri}" x="1014" y="468" width="104" height="108"/>
</svg>`;

await renderPng(touchSvg, 180, 180, resolve(brandDir, "apple-touch-icon.png"));
await renderPng(iconSvg, 512, 512, resolve(brandDir, "icon-512.png"));
await renderPng(ogSvg, 1200, 630, resolve(brandDir, "og.png"));

console.log("Prepared installer, icons and social card.");
