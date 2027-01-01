import {
  createDiagnostic,
  DiagnosticCollector,
  formatGitHubActionsDiagnostic,
} from "../diagnostics/index.js";
import { extractPageHeadings } from "./headings.js";
import { isContentPageFile } from "./source-files.js";
import type { TocHeading } from "../navigation/toc/index.js";
import { readFile, stat } from "node:fs/promises";
import { glob } from "tinyglobby";
import { relative, resolve, sep } from "node:path";
import {
  buildPageRegistry,
  type PageInput,
} from "../registry/index.js";

import type { ContentSourcesConfig, DiscoveredContent } from "./discovery.js";
import { parsePageFrontmatter } from "./parse-page-frontmatter.js";

/**
 * Discover configured documentation files and build their normalized registry.
 * Reads source text, extracts headings and loads configured JSON metadata without importing page components.
 * @param config - Named content sources, TOC defaults and diagnostic settings.
 * @param root - Directory against which source bases are resolved.
 * @returns Registry, original page inputs, heading trees and source metadata.
 * @throws If a source directory, page, metadata file or registry is invalid.
 */
export async function discoverContent(
  config: ContentSourcesConfig,
  root: string,
): Promise<DiscoveredContent> {
  const diagnostics = new DiagnosticCollector();
  const inputs: Record<string, PageInput[]> = {};
  const headings: Record<string, TocHeading[]> = {};
  const metadata: Record<string, Record<string, unknown>> = {};
  for (const [sourceName, source] of Object.entries(config.sources)) {
    const base = resolve(root, source.base);
    let baseInfo;
    try {
      baseInfo = await stat(base);
    } catch (error) {
      if ((error as { code?: string }).code === "ENOENT") {
        throw new Error(
          `Content source "${sourceName}": directory does not exist: ${base}`,
          { cause: error },
        );
      }
      throw error;
    }
    if (!baseInfo.isDirectory()) {
      throw new Error(
        `Content source "${sourceName}": expected directory: ${base}`,
      );
    }
    const files = await glob([...source.include], {
      cwd: base,
      ignore: source.exclude ? [...source.exclude] : [],
      absolute: true,
      onlyFiles: true,
    });
    const pages: PageInput[] = [];
    for (const file of files.sort()) {
      if (
        source.pageFiles === "all"
          ? !/\.mdx?$/.test(file)
          : !isContentPageFile(file)
      )
        continue;
      const name = relative(base, file).split(sep).join("/");
      let raw: string | undefined;
      let phase: "discovery" | "frontmatter" = "discovery";
      try {
        raw = await readFile(file, "utf8");
        phase = "frontmatter";
        const frontmatter = parsePageFrontmatter(raw, file);
        phase = "discovery";
        headings[`${sourceName}/${name}`] = await extractPageHeadings(
          raw,
          file,
        );
        pages.push({ file: name, frontmatter });
      } catch (error) {
        const diagnostic = createDiagnostic(error, {
          code:
            phase === "frontmatter"
              ? "MDX_INVALID_FRONTMATTER"
              : "MDX_DISCOVERY_FAILED",
          phase,
          location: { file },
          source: raw,
        });
        diagnostics.add(diagnostic);
        if (
          config.githubActionsAnnotations ??
          process.env.GITHUB_ACTIONS === "true"
        ) {
          const workspace = process.env.GITHUB_WORKSPACE;
          const annotation = workspace
            ? {
                ...diagnostic,
                location: {
                  ...diagnostic.location,
                  file: relative(workspace, diagnostic.location.file)
                    .split(sep)
                    .join("/"),
                },
              }
            : diagnostic;
          console.error(formatGitHubActionsDiagnostic(annotation));
        }
        if (config.collectDiagnostics === false) diagnostics.throwIfErrors();
      }
    }
    inputs[sourceName] = pages;
    const sourceMetadata: Record<string, unknown> = {};
    if (source.metadata?.length) {
      const files = await glob([...source.metadata], {
        cwd: base,
        absolute: true,
        onlyFiles: true,
      });
      for (const file of files.sort()) {
        const name = relative(base, file).split(sep).join("/");
        if (!name.endsWith(".json")) continue;
        try {
          sourceMetadata[name] = JSON.parse(await readFile(file, "utf8"));
        } catch (error) {
          throw new Error(`${file}: invalid JSON source metadata`, {
            cause: error,
          });
        }
      }
    }
    metadata[sourceName] = sourceMetadata;
  }
  diagnostics.throwIfErrors();
  return {
    inputs,
    headings,
    metadata,
    registry: buildPageRegistry(inputs, { toc: config.toc }),
  };
}
