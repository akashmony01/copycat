import * as cheerio from "cheerio";
import type { AnyNode } from "domhandler";
import type { DetectedSection } from "./types";

const SEMANTIC_TAGS = [
  "header",
  "nav",
  "main",
  "section",
  "article",
  "aside",
  "footer",
];

const SKIP_TAGS = ["script", "style", "link", "meta", "noscript", "template"];

const KNOWN_PATTERNS: [RegExp, string][] = [
  [/hero/i, "hero"],
  [/banner/i, "banner"],
  [/nav(bar|igation)?/i, "nav"],
  [/header/i, "header"],
  [/footer/i, "footer"],
  [/sidebar/i, "sidebar"],
  [/cta|call.?to.?action/i, "cta"],
  [/feature/i, "features"],
  [/pricing/i, "pricing"],
  [/testimonial/i, "testimonials"],
  [/faq/i, "faq"],
  [/contact/i, "contact"],
  [/about/i, "about"],
  [/team/i, "team"],
  [/gallery/i, "gallery"],
  [/content/i, "content"],
  [/services?/i, "services"],
  [/portfolio/i, "portfolio"],
  [/blog/i, "blog"],
  [/subscribe/i, "subscribe"],
  [/newsletter/i, "newsletter"],
];

function getTagName(el: AnyNode): string {
  return "tagName" in el ? (el as unknown as { tagName: string }).tagName?.toLowerCase() : "";
}

function hasSignificantContent(
  $: cheerio.CheerioAPI,
  el: AnyNode
): boolean {
  const $el = $(el);
  const text = $el.text().trim();
  const childCount = $el.children().length;
  const hasMedia =
    $el.find("img, video, svg, canvas, picture, iframe").length > 0;

  if (text.length === 0 && childCount === 0 && !hasMedia) return false;
  return text.length > 10 || childCount > 0 || hasMedia;
}

function generateName(
  $: cheerio.CheerioAPI,
  el: AnyNode,
  index: number,
  usedNames: Set<string>
): string {
  const tagName = getTagName(el);

  // 1. Use semantic tag name
  if (
    SEMANTIC_TAGS.includes(tagName) &&
    tagName !== "section" &&
    tagName !== "article"
  ) {
    return uniqueName(tagName, usedNames);
  }

  // 2. Check id and class for known patterns
  const id = $(el).attr("id") || "";
  const classes = $(el).attr("class") || "";
  const allNames = `${id} ${classes}`.toLowerCase();

  for (const [pattern, name] of KNOWN_PATTERNS) {
    if (pattern.test(allNames)) {
      return uniqueName(name, usedNames);
    }
  }

  // 3. Use id if short
  if (id && id.length <= 20) {
    return uniqueName(id.toLowerCase().replace(/[^a-z0-9-]/g, "-"), usedNames);
  }

  // 4. Check first heading inside
  const heading = $(el).find("h1, h2, h3").first().text().trim();
  if (heading && heading.length <= 30) {
    const slug = heading
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 20);
    if (slug) return uniqueName(slug, usedNames);
  }

  // 5. Fallback
  return uniqueName(`section-${index + 1}`, usedNames);
}

function uniqueName(base: string, usedNames: Set<string>): string {
  let name = base;
  let counter = 2;
  while (usedNames.has(name)) {
    name = `${base}-${counter}`;
    counter++;
  }
  usedNames.add(name);
  return name;
}

export interface DetectionResult {
  sections: DetectedSection[];
  annotatedHtml: string;
}

export function detectSections(html: string): DetectionResult {
  const $ = cheerio.load(html);
  const body = $("body");
  const sections: DetectedSection[] = [];
  const usedNames = new Set<string>();

  let sectionIndex = 0;

  // Remove any previous section annotations
  const clearAnnotations = () => {
    $("[data-copycat-section]").removeAttr("data-copycat-section");
  };

  const addSection = (el: AnyNode) => {
    const $el = $(el);
    const tag = getTagName(el);
    const name = generateName($, el, sectionIndex, usedNames);

    const selector = `[data-copycat-section="${sectionIndex}"]`;
    $el.attr("data-copycat-section", String(sectionIndex));

    sections.push({
      name,
      selector,
      index: sectionIndex,
      tag,
      elementHtml: "",
    });
    sectionIndex++;
  };

  // Strategy 1: Semantic HTML5 elements
  const semanticChildren = body
    .children()
    .toArray()
    .filter((el) => SEMANTIC_TAGS.includes(getTagName(el)));

  if (semanticChildren.length >= 2) {
    body.children().each((_, el) => {
      const tag = getTagName(el);
      if (SKIP_TAGS.includes(tag)) return;
      if (hasSignificantContent($, el)) {
        addSection(el);
      }
    });
  }

  // Strategy 2: Direct body children
  if (sections.length < 2) {
    clearAnnotations();
    sections.length = 0;
    sectionIndex = 0;
    usedNames.clear();

    body.children().each((_, el) => {
      const tag = getTagName(el);
      if (SKIP_TAGS.includes(tag)) return;
      if (hasSignificantContent($, el)) {
        addSection(el);
      }
    });
  }

  // Strategy 3: Go one level deeper
  if (sections.length < 2) {
    clearAnnotations();
    sections.length = 0;
    sectionIndex = 0;
    usedNames.clear();

    const mainContainer =
      body.children("div, main").first() || body.children().first();
    if (mainContainer.length) {
      mainContainer.children().each((_, el) => {
        const tag = getTagName(el);
        if (SKIP_TAGS.includes(tag)) return;
        if (hasSignificantContent($, el)) {
          addSection(el);
        }
      });
    }
  }

  // Fallback: entire body
  if (sections.length === 0) {
    body.attr("data-copycat-section", "0");
    sections.push({
      name: "main",
      selector: '[data-copycat-section="0"]',
      index: 0,
      tag: "body",
      elementHtml: "",
    });
  }

  // Fill in elementHtml now that all sections are annotated
  // Use outerHTML of just the section element (not wrapped in <html><body>)
  for (const section of sections) {
    const sectionEl = $(`[data-copycat-section="${section.index}"]`).first();
    if (sectionEl.length) {
      section.elementHtml = $.html(sectionEl) || "";
    }
  }

  return {
    sections,
    annotatedHtml: $.html(),
  };
}
