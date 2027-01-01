import { parseDocument } from "yaml";
import type { PageFrontmatter } from "../registry/index.js";

/**
 * Read leading YAML frontmatter without compiling or evaluating MDX.
 * @param text - Complete authored Markdown or MDX text.
 * @param filename - Source filename included in validation errors.
 * @returns Parsed metadata, or an empty object when frontmatter is absent or null.
 * @throws If the block is unterminated, invalid YAML, or not an object.
 */
export function parsePageFrontmatter(
  text: string,
  filename: string,
): PageFrontmatter {
  const normalized = text.replace(/^\uFEFF/, "");
  if (!normalized.startsWith("---\n") && !normalized.startsWith("---\r\n"))
    return {};
  const match = /^---\r?\n([\s\S]*?)\r?\n(?:---|\.\.\.)(?:\r?\n|$)/.exec(
    normalized,
  );
  if (!match) throw new Error(`${filename}: unterminated YAML frontmatter`);
  const document = parseDocument(match[1], { uniqueKeys: true, strict: true });
  if (document.errors.length)
    throw new Error(
      `${filename}: invalid YAML frontmatter: ${document.errors.map(/** Extract each YAML parser error message for the combined diagnostic. */ (error) => error.message).join("; ")}`,
    );
  const value: unknown = document.toJS();
  if (value == null) return {};
  if (typeof value !== "object" || Array.isArray(value))
    throw new Error(`${filename}: YAML frontmatter must be an object`);
  return value as PageFrontmatter;
}
