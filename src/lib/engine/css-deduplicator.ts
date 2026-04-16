import postcss from "postcss";

/**
 * Generate a fingerprint for a CSS node, used for deduplication.
 * Normalizes declaration order for consistent comparison.
 */
function fingerprint(node: postcss.ChildNode): string {
  if (node.type === "rule") {
    const rule = node as postcss.Rule;
    const decls = rule.nodes
      ?.filter((n): n is postcss.Declaration => n.type === "decl")
      .map(
        (d) =>
          `${d.prop}:${d.value}${d.important ? "!important" : ""}`
      )
      .sort()
      .join(";");
    return `rule|${rule.selector}|${decls}`;
  }

  if (node.type === "atrule") {
    const atRule = node as postcss.AtRule;
    if (atRule.name === "media" || atRule.name === "supports") {
      // For media queries, fingerprint based on params + child fingerprints
      const childFingerprints = (atRule.nodes || [])
        .map((n) => fingerprint(n))
        .sort()
        .join("|");
      return `atrule|${atRule.name}|${atRule.params}|${childFingerprints}`;
    }
    return `atrule|${atRule.name}|${atRule.params}|${atRule.toString()}`;
  }

  return node.toString();
}

interface DeduplicationResult {
  globalCss: string;
  sectionCss: Map<string, string>;
}

/**
 * Deduplicate CSS rules across sections.
 * Rules appearing in 2+ sections are moved to global.css.
 */
export function deduplicateCSS(
  sectionCssMap: Map<string, string>,
  existingGlobalCss: string
): DeduplicationResult {
  // Parse all section CSS
  const sectionRoots = new Map<string, postcss.Root>();
  for (const [name, css] of sectionCssMap) {
    try {
      sectionRoots.set(name, postcss.parse(css));
    } catch {
      sectionRoots.set(name, postcss.root());
    }
  }

  // Build frequency map
  const frequency = new Map<
    string,
    { count: number; sections: string[]; node: postcss.ChildNode }
  >();

  for (const [sectionName, root] of sectionRoots) {
    root.each((node) => {
      const fp = fingerprint(node);
      if (!frequency.has(fp)) {
        frequency.set(fp, { count: 0, sections: [], node: node.clone() });
      }
      const entry = frequency.get(fp)!;
      entry.count++;
      entry.sections.push(sectionName);
    });
  }

  // Collect shared rules (count >= 2)
  const sharedFingerprints = new Set<string>();
  const globalRoot = postcss.parse(existingGlobalCss);

  for (const [fp, entry] of frequency) {
    if (entry.count >= 2) {
      sharedFingerprints.add(fp);
      globalRoot.append(entry.node.clone());
    }
  }

  // Remove shared rules from section CSS
  const result = new Map<string, string>();
  for (const [name, root] of sectionRoots) {
    const nodesToRemove: postcss.ChildNode[] = [];
    root.each((node) => {
      if (sharedFingerprints.has(fingerprint(node))) {
        nodesToRemove.push(node);
      }
    });
    nodesToRemove.forEach((n) => n.remove());
    result.set(name, root.toString());
  }

  return {
    globalCss: globalRoot.toString(),
    sectionCss: result,
  };
}
