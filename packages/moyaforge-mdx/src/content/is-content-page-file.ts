/**
 * Check whether the final path segment is exactly page.md or page.mdx.
 * @param file - File path with either slash convention.
 * @returns Whether the path matches the canonical landing-page filename.
 * @example isContentPageFile('guide/page.mdx') // true
 */
export function isContentPageFile(file: string): boolean {
  return /^page\.mdx?$/.test(
    file.replaceAll("\\", "/").split("/").at(-1) ?? "",
  );
}
