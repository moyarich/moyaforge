/**
 * Resolve a source-relative content filename to its logical directory segments.
 * Canonical page.md/page.mdx filenames do not add a segment; other documents do.
 * @param file - Source-relative Markdown or MDX filename.
 * @returns Logical directory segments, preserving ordering prefixes.
 * @throws {Error} For absolute/traversing paths or non-Markdown extensions.
 */
export function getContentPathSegments(file: string): string[] {
  const safe = file.replace(/\\/g, "/").replace(/^\.\//, "");
  if (safe.startsWith("/") || safe.split("/").includes(".."))
    throw Error(`${file}: invalid content path`);
  if (!/\.mdx?$/.test(safe))
    throw Error(`${file}: expected Markdown or MDX file`);
  const parts = safe.split("/");
  const filename = parts.pop()!;
  return /^page\.mdx?$/.test(filename)
    ? parts
    : [...parts, filename.replace(/\.mdx?$/, "")];
}
