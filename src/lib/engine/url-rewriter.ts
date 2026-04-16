import * as cheerio from "cheerio";

/**
 * Rewrite asset URLs in HTML to point to local paths.
 */
export function rewriteHtmlUrls(
  html: string,
  rewriteMap: Map<string, string>,
  baseUrl: string
): string {
  // Use xmlMode: false and fragment mode to avoid wrapping in <html><body>
  const $ = cheerio.load(html, { xml: false }, false);

  // Rewrite src attributes
  $("[src]").each((_, el) => {
    const src = $(el).attr("src");
    if (src) {
      try {
        const absUrl = new URL(src, baseUrl).href;
        if (rewriteMap.has(absUrl)) {
          $(el).attr("src", rewriteMap.get(absUrl)!);
        }
      } catch { /* ignore */ }
    }
  });

  // Rewrite data-src (lazy loading)
  $("[data-src]").each((_, el) => {
    const src = $(el).attr("data-src");
    if (src) {
      try {
        const absUrl = new URL(src, baseUrl).href;
        if (rewriteMap.has(absUrl)) {
          $(el).attr("data-src", rewriteMap.get(absUrl)!);
        }
      } catch { /* ignore */ }
    }
  });

  // Rewrite poster attributes
  $("[poster]").each((_, el) => {
    const poster = $(el).attr("poster");
    if (poster) {
      try {
        const absUrl = new URL(poster, baseUrl).href;
        if (rewriteMap.has(absUrl)) {
          $(el).attr("poster", rewriteMap.get(absUrl)!);
        }
      } catch { /* ignore */ }
    }
  });

  // Rewrite srcset
  $("[srcset]").each((_, el) => {
    const srcset = $(el).attr("srcset");
    if (srcset) {
      const rewritten = srcset
        .split(",")
        .map((entry) => {
          const parts = entry.trim().split(/\s+/);
          if (parts[0]) {
            try {
              const absUrl = new URL(parts[0], baseUrl).href;
              if (rewriteMap.has(absUrl)) {
                parts[0] = rewriteMap.get(absUrl)!;
              }
            } catch { /* ignore */ }
          }
          return parts.join(" ");
        })
        .join(", ");
      $(el).attr("srcset", rewritten);
    }
  });

  // Rewrite href for link[rel="icon"] etc
  $("link[href]").each((_, el) => {
    const href = $(el).attr("href");
    if (href) {
      try {
        const absUrl = new URL(href, baseUrl).href;
        if (rewriteMap.has(absUrl)) {
          $(el).attr("href", rewriteMap.get(absUrl)!);
        }
      } catch { /* ignore */ }
    }
  });

  return $.html();
}

/**
 * Rewrite asset URLs in CSS to point to local paths.
 */
export function rewriteCssUrls(
  css: string,
  rewriteMap: Map<string, string>,
  baseUrl: string
): string {
  return css.replace(
    /url\(\s*['"]?([^'")]+)['"]?\s*\)/g,
    (match, urlStr) => {
      const trimmed = urlStr.trim();
      if (trimmed.startsWith("data:")) return match;

      try {
        const absUrl = new URL(trimmed, baseUrl).href;
        if (rewriteMap.has(absUrl)) {
          return `url('${rewriteMap.get(absUrl)!}')`;
        }
      } catch { /* ignore */ }
      return match;
    }
  );
}
