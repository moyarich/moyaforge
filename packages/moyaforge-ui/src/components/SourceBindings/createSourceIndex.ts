import type { SourceBinding, SourceIndex, SourceRange } from "./types.js";

export function createSourceIndex<Key extends string>(
  files: Readonly<Record<string, string>>,
  bindings: readonly SourceBinding<Key>[],
): SourceIndex<Key> {
  const snapshot = Object.freeze({ ...files });
  const index = new Map<Key, SourceRange[]>();
  for (const { key, ranges } of bindings) {
    const entries = index.get(key) ?? [];
    for (const range of ranges) {
      if (!Object.hasOwn(snapshot, range.file) ||
          !Number.isInteger(range.startLine) || !Number.isInteger(range.endLine) ||
          range.startLine < 1 || range.endLine < range.startLine ||
          range.endLine > snapshot[range.file].split(/\r?\n/).length) {
        throw new Error(`Invalid source range: ${key}: ${range.file}`);
      }
      entries.push(Object.freeze({ ...range }));
    }
    index.set(key, entries);
  }
  return {
    files: snapshot,
    bindings: Object.freeze([...index].map(([key, ranges]) => Object.freeze({ key, ranges: Object.freeze([...ranges]) }))),
    resolveRanges(keys) {
      return [...new Set(keys)].flatMap(key => {
        const ranges = index.get(key);
        if (!ranges) throw new Error(`Unknown source key: ${key}`);
        return ranges.map(range => ({ ...range }));
      });
    },
  };
}
