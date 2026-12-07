import { readFileSync, realpathSync } from "node:fs";
import { dirname, join } from "node:path";
import type { VFile } from "vfile";
import {
  directiveHeader,
  previewHeader,
  type DirectiveNode,
} from "../remark-directive/directive-node.js";

export interface PreviewFile {
  label: string;
  code: string;
  language?: string;
}

const previewFilePattern =
  /^\.\/[\w-]+(?:\.[\w-]+)*\.(?:mdx?|tsx|jsx|ts|js|css|json)$/;

/**
 * Read a UTF-8 source tab from the authored MDX file's own directory.
 * Only supported ./ filenames are accepted; realpath checks reject symlinks
 * escaping that directory. The optional language overrides tab highlighting.
 * @param reference - Local reference beginning with ./ and ending in a supported extension.
 * @param filePath - Authored MDX filename used as the resolution base.
 * @param language - Optional source-tab highlighting language.
 * @returns Source tab with its filename, UTF-8 contents and optional language.
 * @throws If the MDX filename is absent, the reference is invalid, or reading fails.
 */
export function readPreviewFile(
  reference: string,
  filePath: string | undefined,
  language?: string,
): PreviewFile {
  if (!filePath)
    throw new Error("A preview-code source requires an MDX filename.");
  if (!previewFilePattern.test(reference))
    throw new Error(`Invalid preview source: ${reference}`);

  const directory = realpathSync(dirname(filePath));
  const path = realpathSync(join(directory, reference));
  if (dirname(path) !== directory)
    throw new Error(`Preview source escapes its directory: ${reference}`);

  return {
    label: reference.slice(2),
    code: readFileSync(path, "utf8"),
    ...(language ? { language } : {}),
  };
}

/**
 * Read local source tabs in authored order.
 * @param child - Source-container directive node.
 * @param file - VFile containing the original authored document.
 * @param filePath - Authored MDX filename for resolving local references.
 * @returns Source files and the optional replacement preset.
 * @throws If filenames are missing, invalid, outside the page directory or unreadable.
 */
export function readPreviewSources(
  child: DirectiveNode,
  file: VFile,
  filePath?: string,
) {
  const refs = previewHeader(
    child.directiveHeader ?? directiveHeader(child.children?.[0], file),
  );
  if (!refs?.sources || !filePath)
    throw new Error(
      "preview-code-sources requires local files and an MDX filename.",
    );

  const files = refs.sources
    .split(",")
    .map(
      /** Trim whitespace around each authored source reference. */ (value) =>
        value.trim(),
    )
    .map(
      /** Read each source reference relative to the authored page. */ (
        reference,
      ) => readPreviewFile(reference, filePath),
    );

  return { files, replacements: refs.replacements };
}
