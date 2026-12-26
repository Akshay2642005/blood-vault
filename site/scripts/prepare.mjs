import { copyFile, mkdir, readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const siteRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const repoRoot = resolve(siteRoot, "..");
const publicDir = resolve(siteRoot, "public");
const brandDir = resolve(publicDir, "brand");

await mkdir(brandDir, { recursive: true });

// The download endpoint always serves the repository's installer.
await copyFile(resolve(repoRoot, "install.sh"), resolve(publicDir, "install.sh"));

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
  <text x="84" y="552" fill="#686868" font-family="OpenMono, ui-monospace, monospace" font-size="21" font-weight="400" letter-spacing="3">LOCAL-FIRST SECRETS · SQLITE · WRITTEN IN BLOOD · v0.1.0</text>
  <text x="84" y="584" fill="#dc1f3a" font-family="OpenMono, ui-monospace, monospace" font-size="21" font-weight="500" letter-spacing="2">blood-vault.pages.dev</text>
  <image href="${markUri}" x="1014" y="468" width="104" height="108"/>
</svg>`;

await renderPng(touchSvg, 180, 180, resolve(brandDir, "apple-touch-icon.png"));
await renderPng(iconSvg, 512, 512, resolve(brandDir, "icon-512.png"));
await renderPng(ogSvg, 1200, 630, resolve(brandDir, "og.png"));

console.log("Prepared installer, icons and social card.");
