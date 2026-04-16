import type postcss from "postcss";

export type ProgressCallback = (
  step: string,
  message: string,
  progress: number
) => void;

export interface FetchResult {
  html: string;
  cssSources: CSSSource[];
  jsContent: string;
  pageUrl: string;
  pageTitle: string;
}

export interface CSSSource {
  href: string | null;
  cssText: string;
  isInline: boolean;
  order: number;
}

export interface DetectedSection {
  name: string;
  selector: string;
  index: number;
  tag: string;
  elementHtml: string;
}

export interface AssetReference {
  originalUrl: string;
  type: "image" | "font" | "video" | "other";
  localPath: string;
  downloaded: boolean;
}

export interface SectionExtraction {
  name: string;
  tag: string;
  html: string;
  css: string;
  cssRuleCount: number;
}

export interface AssemblyResult {
  pageId: string;
  title: string;
  sections: SectionExtraction[];
  globalCss: string;
  globalJs: string;
  assets: AssetReference[];
}
