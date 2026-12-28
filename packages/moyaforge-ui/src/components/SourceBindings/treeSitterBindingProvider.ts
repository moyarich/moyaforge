import type {
  SourceBinding,
  SourceBindingProvider,
  SourceRange,
} from "./types.js";
import {
  parseTaggedComment,
  type TaggedCommentOptions,
} from "./parseTaggedComment.js";

/** Structural subset of a Tree-sitter node; no runtime dependency on a parser package. */
export interface TreeSitterBindingNode {
  readonly type: string;
  readonly text: string;
  readonly startPosition: { row: number; column: number };
  readonly endPosition: { row: number; column: number };
  readonly namedChildren: readonly (TreeSitterBindingNode | null)[];
  readonly previousNamedSibling: TreeSitterBindingNode | null;
}

export interface TreeSitterBindingTree {
  readonly rootNode: TreeSitterBindingNode;
  delete(): void;
}

export interface TreeSitterBindingOptions<
  Metadata = unknown,
> extends TaggedCommentOptions<Metadata> {
  /** Consumer loads the grammar, initializes the parser and returns an owned tree. */
  parse(
    file: string,
    source: string,
  ): TreeSitterBindingTree | Promise<TreeSitterBindingTree>;
  isComment?: (node: TreeSitterBindingNode, file: string) => boolean;
  resolveTarget?: (
    comment: TreeSitterBindingNode,
    file: string,
  ) => TreeSitterBindingNode | null;
  /** Convert parser columns to UTF-16 offsets when the parser reports byte offsets. */
  toColumn?: (line: string, column: number) => number;
}

function commentBody(text: string): string {
  return text
    .replace(/^(?:\/\/|\/\*|#|--|<!--)/, "")
    .replace(/(?:\*\/|-->)$/, "")
    .trim();
}

export function createTreeSitterBindingProvider<
  Key extends string,
  Metadata = unknown,
>(
  options: TreeSitterBindingOptions<Metadata>,
): SourceBindingProvider<Key, Metadata> {
  return {
    async extract(sources, keys) {
      const files: Record<string, string> = Object.create(null);
      const bindings: SourceBinding<Key, Metadata>[] = [];
      const allowed = new Set<string>(keys);
      const found = new Set<string>();
      for (const [file, source] of Object.entries(sources)) {
        const normalized = source.replace(/\r\n/g, "\n");
        const lines = normalized.split("\n");
        const tree = await options.parse(file, normalized);
        try {
          const edits: { row: number; column: number }[] = [];
          const stack = [tree.rootNode];
          const column = (row: number, value: number) =>
            options.toColumn?.(lines[row], value) ?? value;
          while (stack.length) {
            const node = stack.pop()!;
            if (!(
              options.isComment?.(node, file) ??
              /(?:^|_)comment$/.test(node.type)
            )) {
              for (let i = node.namedChildren.length - 1; i >= 0; i--) {
                const child = node.namedChildren[i];
                if (child) stack.push(child);
              }
              continue;
            }
            const annotation = parseTaggedComment(
              commentBody(node.text),
              options,
            );
            if (!annotation) continue;
            if (!allowed.has(annotation.key))
              throw new Error("Unknown source key: " + annotation.key);
            const target = options.resolveTarget
              ? options.resolveTarget(node, file)
              : node.previousNamedSibling;
            if (
              !target ||
              target.endPosition.row !== node.startPosition.row ||
              node.startPosition.row !== node.endPosition.row
            ) {
              throw new Error(
                "Tagged comment must follow a source node on the same line: " +
                  file,
              );
            }
            const row = node.startPosition.row;
            const start = column(row, node.startPosition.column);
            const end = column(row, node.endPosition.column);
            if (lines[row].slice(end).trim())
              throw new Error("Tagged comment must be trailing: " + file);
            const range: SourceRange = {
              file,
              startLine: target.startPosition.row + 1,
              endLine: target.endPosition.row + 1,
              startColumn:
                column(target.startPosition.row, target.startPosition.column) +
                1,
              endColumn:
                column(target.endPosition.row, target.endPosition.column) + 1,
            };
            found.add(annotation.key);
            bindings.push({
              key: annotation.key as Key,
              ranges: [range],
              ...(annotation.id === undefined ? {} : { id: annotation.id }),
              ...(annotation.metadata === undefined
                ? {}
                : { metadata: annotation.metadata }),
            });
            edits.push({ row, column: start });
          }
          for (const edit of edits.sort((a, b) => b.column - a.column))
            lines[edit.row] = lines[edit.row].slice(0, edit.column).trimEnd();
          files[file] = lines.join("\n");
        } finally {
          tree.delete();
        }
      }
      for (const key of keys)
        if (!found.has(key)) throw new Error("Missing source key: " + key);
      return { files, bindings };
    },
  };
}
