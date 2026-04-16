import postcss, { Root, Rule, AtRule, Declaration } from "postcss";
import selectorParser from "postcss-selector-parser";
import * as cheerio from "cheerio";
import type { CSSSource, DetectedSection } from "./types";

// Global selectors that always go to global.css
const GLOBAL_SELECTOR_PATTERNS = [
  /^:root$/,
  /^html$/,
  /^body$/,
  /^\*$/,
  /^::selection$/,
  /^::?-webkit-/,
  /^::?-moz-/,
];

function isGlobalSelector(selector: string): boolean {
  const trimmed = selector.trim();
  return GLOBAL_SELECTOR_PATTERNS.some((p) => p.test(trimmed));
}

/**
 * Strip pseudo-classes and pseudo-elements from a selector
 * so cheerio can match it.
 * e.g. ".nav .link:hover::before" → ".nav .link"
 */
function stripPseudos(selector: string): string {
  try {
    const transform = selectorParser((selectors) => {
      selectors.walk((node) => {
        if (node.type === "pseudo") {
          node.remove();
        }
      });
    });
    return transform.processSync(selector);
  } catch {
    // If the selector can't be parsed, return it as-is
    return selector;
  }
}

/**
 * Check if a selector matches any element inside a section.
 * We query the full document and check if matched elements are inside the section.
 */
function selectorMatchesSection(
  selector: string,
  sectionIndex: number,
  $: cheerio.CheerioAPI
): boolean {
  const matchable = stripPseudos(selector).trim();
  if (!matchable) return false;

  try {
    const matched = $(matchable);
    if (matched.length === 0) return false;

    let found = false;
    matched.each((_, el) => {
      const $el = $(el);
      // Check if this element IS the section root
      if ($el.attr("data-copycat-section") === String(sectionIndex)) {
        found = true;
        return false;
      }
      // Check if any ancestor is the section root
      if ($el.closest(`[data-copycat-section="${sectionIndex}"]`).length > 0) {
        found = true;
        return false;
      }
    });

    return found;
  } catch {
    return false;
  }
}

/**
 * Check which sections a selector matches.
 * Returns a Set of section indices.
 */
function findMatchingSections(
  selector: string,
  sections: DetectedSection[],
  $: cheerio.CheerioAPI
): Set<number> {
  const matches = new Set<number>();
  for (const section of sections) {
    if (selectorMatchesSection(selector, section.index, $)) {
      matches.add(section.index);
    }
  }
  return matches;
}

interface ClassifiedCSS {
  sectionRules: Map<number, postcss.ChildNode[]>;
  globalRules: postcss.ChildNode[];
}

/**
 * Parse and merge all CSS sources into a single AST,
 * then classify each rule into sections or global.
 */
export function classifyCSS(
  cssSources: CSSSource[],
  html: string,
  sections: DetectedSection[]
): ClassifiedCSS {
  const $ = cheerio.load(html);

  // Merge all CSS into one string preserving order
  const allCss = cssSources
    .sort((a, b) => a.order - b.order)
    .map((s) => s.cssText)
    .join("\n");

  let root: Root;
  try {
    root = postcss.parse(allCss);
  } catch {
    return { sectionRules: new Map(), globalRules: [] };
  }

  const sectionRules = new Map<number, postcss.ChildNode[]>();
  const globalRules: postcss.ChildNode[] = [];

  // Initialize section rule arrays
  for (const section of sections) {
    sectionRules.set(section.index, []);
  }

  // Process each top-level node
  root.each((node) => {
    if (node.type === "rule") {
      classifyRule(node as Rule, sections, $, sectionRules, globalRules);
    } else if (node.type === "atrule") {
      classifyAtRule(
        node as AtRule,
        sections,
        $,
        sectionRules,
        globalRules,
        root
      );
    } else if (node.type === "comment") {
      // Skip comments
    } else {
      globalRules.push(node.clone());
    }
  });

  return { sectionRules, globalRules };
}

function classifyRule(
  rule: Rule,
  sections: DetectedSection[],
  $: cheerio.CheerioAPI,
  sectionRules: Map<number, postcss.ChildNode[]>,
  globalRules: postcss.ChildNode[]
): void {
  // Split comma-separated selectors
  const selectors = rule.selectors || [rule.selector];

  // Check if ALL selectors are global
  if (selectors.every((s) => isGlobalSelector(s))) {
    globalRules.push(rule.clone());
    return;
  }

  // Find which sections each selector matches
  const allMatches = new Set<number>();
  for (const selector of selectors) {
    if (isGlobalSelector(selector)) continue;
    const matches = findMatchingSections(selector, sections, $);
    matches.forEach((m) => allMatches.add(m));
  }

  if (allMatches.size === 0) {
    // No matches — keep in global (might be for dynamic content)
    globalRules.push(rule.clone());
  } else if (allMatches.size === 1) {
    // Single section — add to that section
    const idx = [...allMatches][0];
    sectionRules.get(idx)!.push(rule.clone());
  } else {
    // Multiple sections — put in global
    globalRules.push(rule.clone());
  }
}

function classifyAtRule(
  atRule: AtRule,
  sections: DetectedSection[],
  $: cheerio.CheerioAPI,
  sectionRules: Map<number, postcss.ChildNode[]>,
  globalRules: postcss.ChildNode[],
  fullRoot: Root
): void {
  const name = atRule.name.toLowerCase();

  // @font-face → always global
  if (name === "font-face") {
    globalRules.push(atRule.clone());
    return;
  }

  // @keyframes → global (we'll duplicate to sections that need them later)
  if (name === "keyframes" || name === "-webkit-keyframes") {
    globalRules.push(atRule.clone());
    return;
  }

  // @import, @charset, @namespace → global
  if (["import", "charset", "namespace", "layer"].includes(name)) {
    globalRules.push(atRule.clone());
    return;
  }

  // @media, @supports → recurse into child rules
  if (name === "media" || name === "supports") {
    // For each section, build a filtered copy of this @media block
    const sectionMediaRules = new Map<number, postcss.ChildNode[]>();
    const globalMediaRules: postcss.ChildNode[] = [];

    atRule.each((child) => {
      if (child.type === "rule") {
        const rule = child as Rule;
        const selectors = rule.selectors || [rule.selector];

        if (selectors.every((s) => isGlobalSelector(s))) {
          globalMediaRules.push(rule.clone());
          return;
        }

        const allMatches = new Set<number>();
        for (const selector of selectors) {
          if (isGlobalSelector(selector)) continue;
          const matches = findMatchingSections(selector, sections, $);
          matches.forEach((m) => allMatches.add(m));
        }

        if (allMatches.size === 0) {
          globalMediaRules.push(rule.clone());
        } else if (allMatches.size === 1) {
          const idx = [...allMatches][0];
          if (!sectionMediaRules.has(idx)) sectionMediaRules.set(idx, []);
          sectionMediaRules.get(idx)!.push(rule.clone());
        } else {
          globalMediaRules.push(rule.clone());
        }
      } else {
        globalMediaRules.push(child.clone());
      }
    });

    // Create per-section @media blocks
    for (const [idx, rules] of sectionMediaRules) {
      if (rules.length > 0) {
        const mediaClone = postcss.atRule({
          name: atRule.name,
          params: atRule.params,
        });
        rules.forEach((r) => mediaClone.append(r));
        sectionRules.get(idx)!.push(mediaClone);
      }
    }

    // Create global @media block
    if (globalMediaRules.length > 0) {
      const mediaClone = postcss.atRule({
        name: atRule.name,
        params: atRule.params,
      });
      globalMediaRules.forEach((r) => mediaClone.append(r));
      globalRules.push(mediaClone);
    }
    return;
  }

  // Unknown at-rules → global
  globalRules.push(atRule.clone());
}

/**
 * Stringify a list of PostCSS nodes into CSS text.
 */
export function stringifyNodes(nodes: postcss.ChildNode[]): string {
  const root = postcss.root();
  nodes.forEach((n) => root.append(n.clone()));
  return root.toString();
}

/**
 * Find keyframe names referenced in a CSS string.
 */
export function findReferencedKeyframes(css: string): Set<string> {
  const names = new Set<string>();
  try {
    const root = postcss.parse(css);
    root.walkDecls(/^animation(-name)?$/, (decl) => {
      if (decl.prop === "animation-name") {
        decl.value.split(",").forEach((v) => {
          const name = v.trim();
          if (name && name !== "none") names.add(name);
        });
      } else {
        // animation shorthand: extract name (non-standard tokens)
        const builtins = new Set([
          "none", "infinite", "normal", "reverse", "alternate",
          "alternate-reverse", "forwards", "backwards", "both",
          "running", "paused", "ease", "linear", "ease-in",
          "ease-out", "ease-in-out", "step-start", "step-end",
          "initial", "inherit", "unset",
        ]);
        const parts = decl.value.split(",");
        for (const part of parts) {
          const tokens = part.trim().split(/\s+/);
          for (const token of tokens) {
            if (
              !builtins.has(token) &&
              !/^[\d.]+m?s$/.test(token) &&
              !/^\d+$/.test(token) &&
              !/^cubic-bezier/.test(token) &&
              !/^steps/.test(token)
            ) {
              names.add(token);
              break;
            }
          }
        }
      }
    });
  } catch {
    // Ignore parse errors
  }
  return names;
}

/**
 * Find CSS variable references (var(--name)) in CSS text.
 */
export function findReferencedVariables(css: string): Set<string> {
  const vars = new Set<string>();
  const regex = /var\(\s*(--[a-zA-Z0-9_-]+)/g;
  let match;
  while ((match = regex.exec(css)) !== null) {
    vars.add(match[1]);
  }
  return vars;
}
