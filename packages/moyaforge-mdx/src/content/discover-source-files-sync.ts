import { globSync } from "tinyglobby";
import { resolve, relative, sep } from "node:path";
import { isContentPageFile } from "./is-content-page-file.js";
import type { DiscoveredSourceFile } from "./source-files.js";

/**
 * Synchronously discover canonical page files for Vite compatibility adapters.
 * @param base - Directory to search.
 * @param include - Glob patterns; defaults to canonical Markdown and MDX pages.
 * @param exclude - Ignore glob patterns; defaults to none.
 * @returns Sorted absolute and base-relative paths with forward slashes.
 */
export function discoverSourceFilesSync(
  base: string,
  include: readonly string[] = ["**/page.{md,mdx}"],
  exclude: readonly string[] = [],
): DiscoveredSourceFile[] {
  const directory = resolve(base);
  return globSync([...include], {
    cwd: directory,
    ignore: [...exclude],
    absolute: true,
    onlyFiles: true,
  })
    .sort()
    .filter(isContentPageFile)
    .map(
      /** Return normalized absolute and source-relative paths for each discovered file. */ (
        absolute,
      ) => ({
        absolute: absolute.split(sep).join("/"),
        relative: relative(directory, absolute).split(sep).join("/"),
      }),
    );
}
