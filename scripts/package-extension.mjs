import { existsSync, mkdirSync, readFileSync, unlinkSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL(".", import.meta.url)), "..");
const manifestPath = resolve(root, "manifest.json");
const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
const output = resolve(root, process.argv[2] || `dist/autoselect-pro-${manifest.version}.zip`);

const extensionFiles = [
  "background.js",
  "content.js",
  "icons",
  "manifest.json",
  "options.css",
  "options.html",
  "options.js",
  "pdf-viewer.css",
  "pdf-viewer.html",
  "pdf-viewer.js",
  "pdf.min.js",
  "pdf.worker.min.js",
  "popup.css",
  "popup.html",
  "popup.js",
];

const expectedEntries = [
  "background.js",
  "content.js",
  "icons/",
  "icons/icon128.png",
  "icons/icon16.png",
  "icons/icon32.png",
  "icons/icon48.png",
  "manifest.json",
  "options.css",
  "options.html",
  "options.js",
  "pdf-viewer.css",
  "pdf-viewer.html",
  "pdf-viewer.js",
  "pdf.min.js",
  "pdf.worker.min.js",
  "popup.css",
  "popup.html",
  "popup.js",
].sort();

for (const relativePath of extensionFiles) {
  if (!existsSync(resolve(root, relativePath))) {
    throw new Error(`Missing extension asset: ${relativePath}`);
  }
}

mkdirSync(dirname(output), { recursive: true });
if (existsSync(output)) unlinkSync(output);

const result = spawnSync("zip", ["-q", "-X", "-r", output, ...extensionFiles], {
  cwd: root,
  encoding: "utf8",
});
if (result.error || result.status !== 0) {
  throw result.error || new Error(result.stderr || "zip failed");
}

const listing = spawnSync("unzip", ["-Z1", output], { encoding: "utf8" });
if (listing.error || listing.status !== 0) {
  throw listing.error || new Error(listing.stderr || "unzip listing failed");
}
const actualEntries = listing.stdout.split(/\r?\n/).filter(Boolean).sort();
if (JSON.stringify(actualEntries) !== JSON.stringify(expectedEntries)) {
  throw new Error(`Unexpected extension package contents:\n${actualEntries.join("\n")}`);
}

console.log(`Packaged AutoSelect Pro ${manifest.version}: ${output}`);
console.log(`Verified ${actualEntries.length} entries; no source, docs, or environment files included.`);
