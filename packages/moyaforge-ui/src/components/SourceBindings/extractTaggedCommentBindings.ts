import type {
  SourceBinding,
  SourceBindingProvider,
  SourceBindingResult,
} from "./types.js";
import {
  parseTaggedComment,
  type TaggedCommentOptions,
} from "./parseTaggedComment.js";

export interface CommentSyntax {
  open: string;
  close?: string;
}
export interface TaggedCommentBindingOptions<
  Metadata = unknown,
> extends TaggedCommentOptions<Metadata> {
  commentSyntax?: (file: string) => CommentSyntax;
}

function defaultSyntax(file: string): CommentSyntax {
  const ext = file.split(".").pop()?.toLowerCase();
  if (["py", "rb", "sh", "yaml", "yml", "toml", "r"].includes(ext ?? ""))
    return { open: "#" };
  if (["lua", "sql"].includes(ext ?? "")) return { open: "--" };
  if (ext === "html" || ext === "xml") return { open: "<!--", close: "-->" };
  if (ext === "css") return { open: "/*", close: "*/" };
  if (
    [
      "js",
      "jsx",
      "ts",
      "tsx",
      "cs",
      "java",
      "c",
      "cpp",
      "h",
      "hpp",
      "go",
      "kt",
      "swift",
      "rs",
      "php",
      "dart",
    ].includes(ext ?? "")
  )
    return { open: "//" };
  throw new Error("Unsupported comment syntax: " + file);
}

/** Lightweight trailing-comment scanner; use a grammar-aware provider for complex lexical syntax. */
function findComment(line: string, open: string): number {
  let quote = "";
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quote) {
      if (ch === "\\") i++;
      else if (ch === quote) quote = "";
    } else if (line.startsWith(open, i)) return i;
    else if (ch === '"' || ch === "'" || ch === "`") quote = ch;
  }
  return -1;
}

export function extractTaggedCommentBindings<
  Key extends string,
  Metadata = unknown,
>(
  sources: Readonly<Record<string, string>>,
  keys: readonly Key[],
  options: TaggedCommentBindingOptions<Metadata> = {},
): SourceBindingResult<Key, Metadata> {
  const files: Record<string, string> = Object.create(null);
  const bindings: SourceBinding<Key, Metadata>[] = [];
  const allowed = new Set<string>(keys);
  const found = new Set<string>();
  for (const [file, source] of Object.entries(sources)) {
    const syntax = (options.commentSyntax ?? defaultSyntax)(file);
    if (!syntax.open || syntax.close === "")
      throw new Error("Invalid comment syntax");
    files[file] = source
      .split(/\r?\n/)
      .map((line, offset) => {
        const start = findComment(line, syntax.open);
        if (start < 0) return line;
        let body = line.slice(start + syntax.open.length);
        if (syntax.close) {
          if (!body.trimEnd().endsWith(syntax.close)) return line;
          body = body.trimEnd().slice(0, -syntax.close.length);
        }
        const annotation = parseTaggedComment(body, options);
        if (!annotation) return line;
        if (!allowed.has(annotation.key))
          throw new Error("Unknown source key: " + annotation.key);
        if (!line.slice(0, start).trim())
          throw new Error(
            "Tagged comment must follow source code: " +
              file +
              ":" +
              (offset + 1),
          );
        found.add(annotation.key);
        const key = annotation.key as Key;
        const previous = bindings.at(-1);
        if (
          annotation.metadata === undefined &&
          previous?.metadata === undefined &&
          previous?.key === key &&
          previous.ranges[0]?.file === file &&
          previous.ranges[0].endLine === offset
        ) {
          previous.ranges[0].endLine = offset + 1;
        } else {
          bindings.push({
            key,
            ranges: [{ file, startLine: offset + 1, endLine: offset + 1 }],
            ...(annotation.id === undefined ? {} : { id: annotation.id }),
            ...(annotation.metadata === undefined
              ? {}
              : { metadata: annotation.metadata }),
          });
        }
        return line.slice(0, start).trimEnd();
      })
      .join("\n");
  }
  for (const key of keys)
    if (!found.has(key)) throw new Error("Missing source key: " + key);
  return { files, bindings };
}

export function createTaggedCommentBindingProvider<
  Key extends string,
  Metadata = unknown,
>(
  options: TaggedCommentBindingOptions<Metadata> = {},
): SourceBindingProvider<Key, Metadata> {
  return {
    extract: (files, keys) =>
      extractTaggedCommentBindings(files, keys, options),
  };
}
