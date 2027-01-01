import type { TocHeading } from "../navigation/toc/index.js";
import type { PageInput, PageRegistry, TocSetting } from "../registry/index.js";

export interface ContentSource {
  base: string;
  /** Tinyglobby patterns, including brace expansion for file extensions. */
  include: readonly string[];
  /** Include ordinary Markdown files in addition to directory landing pages. */
  pageFiles?: "canonical" | "all";
  /** Tinyglobby ignore patterns; brace expansion can group filename variants. */
  exclude?: readonly string[];
  metadata?: readonly string[];
  navigation?: { label?: string; order?: number };
}
export interface ContentSourcesConfig {
  sources: Record<string, ContentSource>;
  /** Default TOC configuration, overridden by per-page YAML frontmatter. */
  toc?: TocSetting;
  /** Collect errors across pages before failing. Defaults to true. */
  collectDiagnostics?: boolean;
  /** Emit GitHub Actions annotations when running in CI. Defaults to auto. */
  githubActionsAnnotations?: boolean;
}

export interface DiscoveredContent {
  registry: PageRegistry;
  inputs: Record<string, PageInput[]>;
  headings: Record<string, TocHeading[]>;
  /** Source-relative identity metadata, kept separate from authored page frontmatter. */
  metadata: Record<string, Record<string, unknown>>;
}

export { parsePageFrontmatter } from "./parse-page-frontmatter.js";
export { discoverContent } from "./discover-content.js";
export { createContentDiscovery } from "./create-content-discovery.js";
