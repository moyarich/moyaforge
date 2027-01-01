const PREFIX = /^\d+[-_ ]/;

/**
 * Derive a readable fallback title from a directory or filename segment.
 * @param value - Segment with an optional numeric order prefix.
 * @returns Title with word separators converted to spaces.
 * @example titleFromSegment("02-getting-started") // "Getting Started"
 */
export const titleFromSegment = (value: string) =>
  value
    .replace(PREFIX, "")
    .replace(/[-_]+/g, " ")
    .replace(
      /\b\w/g,
      /** Capitalize each word's initial character for fallback titles. */ (
        v,
      ) => v.toUpperCase(),
    );
