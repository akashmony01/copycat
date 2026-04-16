import { chromium } from "playwright";
import type { FetchResult, CSSSource, ProgressCallback } from "./types";

export async function fetchPage(
  url: string,
  onProgress: ProgressCallback
): Promise<FetchResult> {
  onProgress("launching-browser", "Launching browser...", 0);

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1920, height: 1080 },
    userAgent:
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
  });
  const page = await context.newPage();

  try {
    onProgress("fetching-page", "Fetching page...", 5);
    await page.goto(url, { waitUntil: "networkidle", timeout: 30000 });

    // Wait a bit more for any late JS
    await page.waitForTimeout(1000);

    onProgress("extracting-css", "Extracting CSS...", 10);

    // Extract all stylesheets
    const cssSources: CSSSource[] = await page.evaluate(() => {
      const sources: Array<{
        href: string | null;
        cssText: string;
        isInline: boolean;
        order: number;
      }> = [];

      let order = 0;
      for (const sheet of document.styleSheets) {
        try {
          let cssText = "";
          for (const rule of sheet.cssRules) {
            cssText += rule.cssText + "\n";
          }
          sources.push({
            href: sheet.href,
            cssText,
            isInline: !sheet.href,
            order: order++,
          });
        } catch {
          // CORS-blocked stylesheet
          if (sheet.href) {
            sources.push({
              href: sheet.href,
              cssText: "",
              isInline: false,
              order: order++,
            });
          }
        }
      }
      return sources;
    });

    // Fetch CORS-blocked stylesheets
    onProgress("extracting-css", "Fetching external stylesheets...", 12);
    for (const source of cssSources) {
      if (source.href && !source.cssText) {
        try {
          source.cssText = await page.evaluate(async (href: string) => {
            const res = await fetch(href);
            return res.text();
          }, source.href);
        } catch {
          // Skip if can't fetch
        }
      }
    }

    onProgress("extracting-html", "Extracting HTML...", 15);
    const html = await page.content();
    const pageTitle = await page.title();

    // Extract JS — both inline and external scripts
    onProgress("extracting-js", "Extracting JavaScript...", 18);
    const scriptData = await page.evaluate(() => {
      const scripts: Array<{ src: string | null; content: string }> = [];
      document.querySelectorAll("script").forEach((script) => {
        if (script.src) {
          scripts.push({ src: script.src, content: "" });
        } else if (script.textContent) {
          scripts.push({ src: null, content: script.textContent });
        }
      });
      return scripts;
    });

    // Fetch external scripts
    const jsParts: string[] = [];
    for (const script of scriptData) {
      if (script.src) {
        try {
          const jsText = await page.evaluate(async (src: string) => {
            const res = await fetch(src);
            return res.text();
          }, script.src);
          jsParts.push(`// Source: ${script.src}\n${jsText}`);
        } catch {
          jsParts.push(`// Failed to fetch: ${script.src}`);
        }
      } else if (script.content) {
        jsParts.push(script.content);
      }
    }

    const jsContent = jsParts.join("\n\n");

    return {
      html,
      cssSources,
      jsContent,
      pageUrl: url,
      pageTitle,
    };
  } finally {
    await browser.close();
  }
}
