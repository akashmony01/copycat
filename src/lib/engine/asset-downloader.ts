import * as cheerio from "cheerio";
import { createHash } from "node:crypto";
import path from "node:path";
import fs from "node:fs";
import { ensureDir } from "@/lib/utils/file-helpers";
import type { AssetReference, ProgressCallback } from "./types";

const IMAGE_EXTENSIONS = new Set([
  ".jpg", ".jpeg", ".png", ".gif", ".svg", ".webp", ".avif", ".ico", ".bmp",
]);
const FONT_EXTENSIONS = new Set([
  ".woff", ".woff2", ".ttf", ".otf", ".eot",
]);
const VIDEO_EXTENSIONS = new Set([
  ".mp4", ".webm", ".ogg", ".mov",
]);

function classifyUrl(url: string): AssetReference["type"] {
  try {
    const pathname = new URL(url).pathname.toLowerCase();
    const ext = path.extname(pathname);
    if (IMAGE_EXTENSIONS.has(ext)) return "image";
    if (FONT_EXTENSIONS.has(ext)) return "font";
    if (VIDEO_EXTENSIONS.has(ext)) return "video";

    // Check for common image CDN patterns
    if (/\.(jpg|jpeg|png|gif|svg|webp|avif)/i.test(url)) return "image";
    if (/\.(woff2?|ttf|otf|eot)/i.test(url)) return "font";
  } catch {
    // not a valid URL
  }
  return "other";
}

function getAssetDir(type: AssetReference["type"]): string {
  switch (type) {
    case "image": return "images";
    case "font": return "fonts";
    case "video": return "videos";
    default: return "other";
  }
}

function generateFilename(url: string): string {
  try {
    const parsed = new URL(url);
    const basename = path.basename(parsed.pathname) || "asset";
    const ext = path.extname(basename);
    const name = path.basename(basename, ext) || "asset";
    const hash = createHash("sha256").update(url).digest("hex").slice(0, 8);
    return `${name}-${hash}${ext || ".bin"}`;
  } catch {
    const hash = createHash("sha256").update(url).digest("hex").slice(0, 8);
    return `asset-${hash}.bin`;
  }
}

function generatePlaceholderSvg(width = 800, height = 400): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <rect fill="#1a1d2e" width="100%" height="100%"/>
  <text fill="#6b7280" font-family="Arial" font-size="16" text-anchor="middle" x="${width / 2}" y="${height / 2}">Image placeholder</text>
</svg>`;
}

/**
 * Discover all asset URLs from HTML and CSS.
 */
export function discoverAssets(
  html: string,
  cssText: string,
  baseUrl: string
): string[] {
  const urls = new Set<string>();
  const $ = cheerio.load(html);

  // HTML attributes
  const attrSelectors = [
    { sel: "img[src]", attr: "src" },
    { sel: "video[src]", attr: "src" },
    { sel: "video[poster]", attr: "poster" },
    { sel: "source[src]", attr: "src" },
    { sel: "link[rel='icon'][href]", attr: "href" },
    { sel: "link[rel='shortcut icon'][href]", attr: "href" },
    { sel: "link[rel='apple-touch-icon'][href]", attr: "href" },
    { sel: "img[data-src]", attr: "data-src" },
  ];

  for (const { sel, attr } of attrSelectors) {
    $(sel).each((_, el) => {
      const val = $(el).attr(attr);
      if (val) {
        try {
          urls.add(new URL(val, baseUrl).href);
        } catch { /* ignore invalid */ }
      }
    });
  }

  // srcset
  $("img[srcset], source[srcset]").each((_, el) => {
    const srcset = $(el).attr("srcset");
    if (srcset) {
      srcset.split(",").forEach((entry) => {
        const parts = entry.trim().split(/\s+/);
        if (parts[0]) {
          try {
            urls.add(new URL(parts[0], baseUrl).href);
          } catch { /* ignore */ }
        }
      });
    }
  });

  // CSS url() references
  const cssUrlRegex = /url\(\s*['"]?([^'")]+)['"]?\s*\)/g;
  let match;
  while ((match = cssUrlRegex.exec(cssText)) !== null) {
    const urlStr = match[1].trim();
    if (urlStr.startsWith("data:")) continue;
    try {
      urls.add(new URL(urlStr, baseUrl).href);
    } catch { /* ignore */ }
  }

  return [...urls];
}

/**
 * Download all assets and return references with local paths.
 */
export async function downloadAssets(
  assetUrls: string[],
  assetsDir: string,
  onProgress: ProgressCallback,
  progressStart: number,
  progressEnd: number
): Promise<AssetReference[]> {
  const refs: AssetReference[] = [];
  const total = assetUrls.length;

  for (let i = 0; i < assetUrls.length; i++) {
    const url = assetUrls[i];
    const type = classifyUrl(url);

    if (type === "other") continue;

    const subDir = getAssetDir(type);
    const filename = generateFilename(url);
    const relPath = `assets/${subDir}/${filename}`;
    const absPath = path.join(assetsDir, "..", relPath);

    ensureDir(path.dirname(absPath));

    const progress =
      progressStart + ((i / total) * (progressEnd - progressStart));
    onProgress(
      "downloading-assets",
      `Downloading assets (${i + 1}/${total})...`,
      progress
    );

    let downloaded = false;
    try {
      const response = await fetch(url, {
        signal: AbortSignal.timeout(10000),
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
        },
      });

      if (response.ok) {
        const buffer = Buffer.from(await response.arrayBuffer());
        fs.writeFileSync(absPath, buffer);
        downloaded = true;
      }
    } catch {
      // Download failed — use placeholder
    }

    if (!downloaded && type === "image") {
      // Write placeholder SVG
      const placeholderPath = absPath.replace(/\.[^.]+$/, ".svg");
      fs.writeFileSync(placeholderPath, generatePlaceholderSvg());
      refs.push({
        originalUrl: url,
        type,
        localPath: relPath.replace(/\.[^.]+$/, ".svg"),
        downloaded: false,
      });
      continue;
    }

    refs.push({
      originalUrl: url,
      type,
      localPath: relPath,
      downloaded,
    });
  }

  return refs;
}

/**
 * Build a URL rewrite map from asset references.
 * URLs point to /api/assets/{projectId}/... so they work in the browser.
 */
export function buildRewriteMap(
  assets: AssetReference[],
  projectId: string
): Map<string, string> {
  const map = new Map<string, string>();
  for (const asset of assets) {
    // Include all downloaded assets + all images (even placeholders)
    if (asset.downloaded || asset.type === "image") {
      map.set(asset.originalUrl, `/api/assets/${projectId}/${asset.localPath}`);
    }
  }
  return map;
}
