import { nanoid } from "nanoid";
import * as cheerio from "cheerio";
import { getDb, getPageDir, getProjectDir } from "@/lib/db";
import { ensureDir, writeFile } from "@/lib/utils/file-helpers";
import { getSectionColor } from "@/lib/utils/colors";
import { fetchPage } from "./fetcher";
import { detectSections } from "./section-detector";
import { classifyCSS, stringifyNodes } from "./css-parser";
import {
  discoverAssets,
  downloadAssets,
  buildRewriteMap,
} from "./asset-downloader";
import { rewriteHtmlUrls, rewriteCssUrls } from "./url-rewriter";
import { deduplicateCSS } from "./css-deduplicator";
import type { ProgressCallback, AssemblyResult } from "./types";

export async function assemblePage(
  projectId: string,
  url: string,
  onProgress: ProgressCallback
): Promise<AssemblyResult> {
  const pageId = nanoid(12);
  const pageDir = getPageDir(projectId, pageId);
  const projectDir = getProjectDir(projectId);

  ensureDir(pageDir);
  ensureDir(`${pageDir}/sections`);

  // ============================================
  // Stage 1: Fetch page (0-20%)
  // ============================================
  const fetchResult = await fetchPage(url, onProgress);

  onProgress("saving-original", "Saving original HTML...", 20);
  writeFile(`${pageDir}/original.html`, fetchResult.html);

  // ============================================
  // Stage 2: Detect sections (20-30%)
  // ============================================
  onProgress("detecting-sections", "Detecting page sections...", 22);

  // detectSections returns annotated HTML with data-copycat-section attributes
  const { sections, annotatedHtml } = detectSections(fetchResult.html);

  onProgress(
    "detecting-sections",
    `Detected ${sections.length} sections`,
    30
  );

  // ============================================
  // Stage 3: Classify CSS per section (30-50%)
  // ============================================
  onProgress("classifying-css", "Analyzing CSS rules...", 32);

  const { sectionRules, globalRules } = classifyCSS(
    fetchResult.cssSources,
    annotatedHtml,
    sections
  );

  onProgress("classifying-css", "CSS rules classified", 50);

  // ============================================
  // Stage 4: Download assets (50-75%)
  // ============================================
  onProgress("discovering-assets", "Discovering assets...", 52);

  const allCssText = fetchResult.cssSources
    .map((s) => s.cssText)
    .join("\n");

  const assetUrls = discoverAssets(annotatedHtml, allCssText, url);

  const assets = await downloadAssets(
    assetUrls,
    `${projectDir}/assets`,
    onProgress,
    55,
    75
  );

  // ============================================
  // Stage 5: Build rewrite map and rewrite URLs (75-85%)
  // ============================================
  onProgress("rewriting-urls", "Rewriting asset URLs...", 76);

  const rewriteMap = buildRewriteMap(assets, projectId);

  // Stringify section CSS and rewrite URLs
  const sectionCssMap = new Map<string, string>();
  const sectionExtractions: AssemblyResult["sections"] = [];

  for (const section of sections) {
    const rules = sectionRules.get(section.index) || [];
    let sectionCss = stringifyNodes(rules);
    sectionCss = rewriteCssUrls(sectionCss, rewriteMap, url);

    // Get section HTML from the annotated HTML
    // Strip annotation attributes and script tags (JS is kept global, not per-section)
    let sectionHtml = section.elementHtml;
    sectionHtml = sectionHtml.replace(/\s*data-copycat-section="\d+"/g, "");
    sectionHtml = sectionHtml.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "");
    sectionHtml = rewriteHtmlUrls(sectionHtml, rewriteMap, url);

    sectionCssMap.set(section.name, sectionCss);
    sectionExtractions.push({
      name: section.name,
      tag: section.tag,
      html: sectionHtml,
      css: sectionCss,
      cssRuleCount: rules.length,
    });
  }

  // Global CSS
  let globalCss = stringifyNodes(globalRules);
  globalCss = rewriteCssUrls(globalCss, rewriteMap, url);

  // ============================================
  // Stage 6: Deduplicate CSS (85-92%)
  // ============================================
  onProgress("deduplicating", "Deduplicating shared CSS...", 86);

  const deduped = deduplicateCSS(sectionCssMap, globalCss);

  // Update section CSS after dedup
  for (const extraction of sectionExtractions) {
    extraction.css = deduped.sectionCss.get(extraction.name) || extraction.css;
  }
  globalCss = deduped.globalCss;

  // ============================================
  // Stage 7: Write files (92-98%)
  // ============================================
  onProgress("writing-files", "Writing project files...", 93);

  // Write global files
  writeFile(`${pageDir}/global.css`, globalCss);
  writeFile(`${pageDir}/global.js`, fetchResult.jsContent);

  // Write section files
  for (const section of sections) {
    const extraction = sectionExtractions.find((s) => s.name === section.name)!;
    const sectionDir = `${pageDir}/sections`;
    writeFile(
      `${sectionDir}/section-${section.index}-${section.name}.html`,
      extraction.html
    );
    writeFile(
      `${sectionDir}/section-${section.index}-${section.name}.css`,
      extraction.css
    );
  }

  // Build reconstructed HTML
  const reconstructedHtml = buildReconstructedHtml(
    sectionExtractions,
    sections,
    globalCss,
    fetchResult.jsContent,
    fetchResult.pageTitle
  );
  writeFile(`${pageDir}/reconstructed.html`, reconstructedHtml);

  // ============================================
  // Stage 8: Save to database (98-100%)
  // ============================================
  onProgress("saving-db", "Saving to database...", 98);

  const db = getDb();

  db.prepare(
    "INSERT INTO pages (id, project_id, url, title, status) VALUES (?, ?, ?, ?, 'ready')"
  ).run(pageId, projectId, url, fetchResult.pageTitle);

  for (const section of sections) {
    const extraction = sectionExtractions.find((s) => s.name === section.name)!;
    const sectionId = nanoid(12);
    db.prepare(
      `INSERT INTO sections (id, page_id, order_index, name, original_tag, html_file, css_file, css_rule_count, asset_count, excluded, color)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`
    ).run(
      sectionId,
      pageId,
      section.index,
      section.name,
      section.tag,
      `sections/section-${section.index}-${section.name}.html`,
      `sections/section-${section.index}-${section.name}.css`,
      extraction.cssRuleCount,
      0,
      getSectionColor(section.index)
    );
  }

  // Update project timestamp
  db.prepare(
    "UPDATE projects SET updated_at = datetime('now') WHERE id = ?"
  ).run(projectId);

  onProgress("complete", "Page added successfully!", 100);

  return {
    pageId,
    title: fetchResult.pageTitle,
    sections: sectionExtractions,
    globalCss,
    globalJs: fetchResult.jsContent,
    assets,
  };
}

function buildReconstructedHtml(
  sections: AssemblyResult["sections"],
  detectedSections: { name: string; index: number }[],
  globalCss: string,
  globalJs: string,
  title: string
): string {
  const sectionCssLinks = detectedSections
    .map(
      (s) =>
        `  <link rel="stylesheet" href="sections/section-${s.index}-${s.name}.css">`
    )
    .join("\n");

  const sectionHtmlParts = sections
    .map(
      (s, i) =>
        `  <div data-copycat-section="${i}" data-copycat-name="${s.name}">\n${s.html}\n  </div>`
    )
    .join("\n\n");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title}</title>
  <link rel="stylesheet" href="global.css">
${sectionCssLinks}
</head>
<body>
${sectionHtmlParts}
  <script>
${globalJs}
  </script>
</body>
</html>`;
}
