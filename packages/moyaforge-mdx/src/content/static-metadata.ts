import type { ContentManifestEntry } from "./manifest.js";

/** Portable, deterministic description of routable content for static consumers. */
export interface StaticPageMetadata {
  path: string;
  title: string;
  description?: string;
  source: string;
  sourceFile: string;
  headings: { id: string; label: string; depth: number }[];
}

/** Flatten nested heading records into a depth-first list of public IDs, labels and depths. */
function flattenHeadings(
  headings: ContentManifestEntry["headings"],
): StaticPageMetadata["headings"] {
  return headings.flatMap(
    /** Emit the current heading followed by its flattened descendants. */ (
      heading,
    ) => [
      { id: heading.id, label: heading.value, depth: heading.depth },
      ...flattenHeadings(heading.children ?? []),
    ],
  );
}

/**
 * Produce portable JSON-serializable metadata for routable pages.
 * Flattens heading trees, excludes disabled pages and retains hidden routes.
 * @param manifest - Canonical page records with headings.
 * @returns Metadata records sorted by route path.
 */
export function createStaticPageMetadata(
  manifest: readonly ContentManifestEntry[],
): StaticPageMetadata[] {
  return manifest
    .filter(
      /** Exclude disabled pages from public metadata. */ (page) =>
        page.navigation !== "disabled",
    )
    .map(
      /** Project a registry page onto its serializable metadata fields. */ (
        page,
      ) => ({
        path: page.path,
        title: page.title,
        ...(page.description ? { description: page.description } : {}),
        source: page.source,
        sourceFile: page.file,
        headings: flattenHeadings(page.headings),
      }),
    )
    .sort(
      /** Sort metadata by route using a fixed locale. */ (a, b) =>
        a.path.localeCompare(b.path, "en"),
    );
}
