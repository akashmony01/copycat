export const dynamic = "force-dynamic";

import { getDb, getPageDir } from "@/lib/db";
import { readFile } from "@/lib/utils/file-helpers";
import type { Section } from "@/lib/types/project";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ projectId: string; pageId: string }> }
) {
  const { projectId, pageId } = await params;
  const url = new URL(request.url);
  const mode = url.searchParams.get("mode") || "reconstructed";

  const db = getDb();
  const page = db
    .prepare("SELECT * FROM pages WHERE id = ? AND project_id = ?")
    .get(pageId, projectId) as { url: string } | undefined;

  if (!page) {
    return new Response("Page not found", { status: 404 });
  }

  const pageDir = getPageDir(projectId, pageId);

  if (mode === "original") {
    const originalHtml = readFile(`${pageDir}/original.html`);
    if (!originalHtml) {
      return new Response("Original HTML not found", { status: 404 });
    }
    // Add base tag so relative resources (images, CSS) load from original URL
    const baseUrl = page.url.endsWith("/") ? page.url : page.url + "/";
    let htmlWithBase = originalHtml.replace(
      /<head[^>]*>/i,
      `$&<base href="${baseUrl}">`
    );
    // Strip all script tags to prevent JS from re-initializing and hiding content.
    // Playwright already captured the DOM after JS ran, so re-running JS
    // (especially frameworks like Alpine.js, React, etc.) would double-process
    // the already-rendered DOM and break things.
    htmlWithBase = htmlWithBase.replace(
      /<script\b[^>]*>[\s\S]*?<\/script>/gi,
      ""
    );
    return new Response(htmlWithBase, {
      headers: { "Content-Type": "text/html" },
    });
  }

  // Reconstructed mode — build from section files
  const sections = db
    .prepare(
      "SELECT * FROM sections WHERE page_id = ? ORDER BY order_index ASC"
    )
    .all(pageId) as Section[];

  const globalCss = readFile(`${pageDir}/global.css`) || "";
  const globalJs = readFile(`${pageDir}/global.js`) || "";

  const pageRecord = db
    .prepare("SELECT * FROM pages WHERE id = ?")
    .get(pageId) as { title: string } | undefined;

  let sectionCssBlocks = "";
  let sectionHtmlBlocks = "";

  const sectionSelectors: string[] = [];

  for (const section of sections) {
    if (section.excluded) continue;

    const sectionCss = readFile(`${pageDir}/${section.css_file}`) || "";
    const sectionHtml = readFile(`${pageDir}/${section.html_file}`) || "";

    sectionCssBlocks += `\n/* Section: ${section.name} */\n${sectionCss}\n`;
    sectionHtmlBlocks += `\n<div data-copycat-preview-section="${section.id}" data-copycat-name="${section.name}" data-copycat-id="${section.id}">\n${sectionHtml}\n</div>\n`;
    sectionSelectors.push(`[data-copycat-preview-section="${section.id}"]`);
  }

  // Coordination script for postMessage overlay sync
  const coordinationScript = `
(function() {
  var SECTION_SELECTORS = ${JSON.stringify(sectionSelectors)};

  function reportRects() {
    var rects = SECTION_SELECTORS.map(function(sel, i) {
      var el = document.querySelector(sel);
      if (!el) return null;
      var r = el.getBoundingClientRect();
      return {
        index: i,
        top: r.top + window.scrollY,
        left: r.left + window.scrollX,
        width: r.width,
        height: r.height,
        sectionId: el.getAttribute('data-copycat-id'),
        sectionName: el.getAttribute('data-copycat-name')
      };
    }).filter(Boolean);
    window.parent.postMessage({ type: 'copycat-section-rects', rects: rects }, '*');
  }

  function onReady() {
    reportRects();
    window.addEventListener('resize', reportRects);
    window.addEventListener('scroll', reportRects);
    if (typeof ResizeObserver !== 'undefined') {
      new ResizeObserver(reportRects).observe(document.body);
    }

    document.addEventListener('click', function(e) {
      e.preventDefault();
      e.stopPropagation();
      window.parent.postMessage({
        type: 'copycat-click',
        x: e.clientX + window.scrollX,
        y: e.clientY + window.scrollY
      }, '*');
    }, true);
  }

  if (document.readyState === 'complete' || document.readyState === 'interactive') {
    setTimeout(onReady, 100);
  } else {
    window.addEventListener('DOMContentLoaded', function() {
      setTimeout(onReady, 100);
    });
  }

  // Also report after all images load
  window.addEventListener('load', function() {
    setTimeout(reportRects, 200);
  });
})();
`;

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${pageRecord?.title || "Preview"}</title>
  <style>
/* Global CSS */
${globalCss}

/* Section CSS */
${sectionCssBlocks}
  </style>
</head>
<body>
${sectionHtmlBlocks}
<script>
${coordinationScript}
</script>
</body>
</html>`;

  return new Response(html, {
    headers: { "Content-Type": "text/html" },
  });
}
