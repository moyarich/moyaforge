/**
 * Resolve explicit order, then the final segment's numeric prefix.
 * Source roots default to -1; unnumbered pages default to Number.MAX_SAFE_INTEGER.
 * @param segments - Logical directory segments for the page.
 * @param explicitOrder - Optional frontmatter order, which takes precedence.
 * @returns Numeric sorting priority.
 * @example getPageOrder(["02-guides"]) // 2
 */
export function getPageOrder(
  segments: readonly string[],
  explicitOrder?: number,
): number {
  return (
    explicitOrder ??
    (segments.length === 0
      ? -1
      : Number(
          /^(\d+)[-_ ]/.exec(segments.at(-1)!)?.[1] ?? Number.MAX_SAFE_INTEGER,
        ))
  );
}
