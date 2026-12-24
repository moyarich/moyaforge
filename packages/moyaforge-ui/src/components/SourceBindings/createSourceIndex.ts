import type { SourceBinding, SourceIndex, SourceRange } from "./types.js";

export function createSourceIndex<Key extends string, Metadata = unknown>(
  files: Readonly<Record<string, string>>,
  bindings: readonly SourceBinding<Key, Metadata>[],
): SourceIndex<Key, Metadata> {
  const snapshot = Object.freeze({ ...files });
  const index = new Map<Key, SourceBinding<Key, Metadata>[]>();
  const entries = bindings.map(binding => {
    const ranges = binding.ranges.map(range => {
      const lines = snapshot[range.file]?.split(/\r?\n/);
      if (!Object.hasOwn(snapshot, range.file) || !lines ||
          !Number.isInteger(range.startLine) || !Number.isInteger(range.endLine) ||
          range.startLine < 1 || range.endLine < range.startLine || range.endLine > lines.length ||
          (range.startColumn !== undefined && (!Number.isInteger(range.startColumn) || range.startColumn < 1 || range.startColumn > lines[range.startLine - 1].length + 1)) ||
          (range.endColumn !== undefined && (!Number.isInteger(range.endColumn) || range.endColumn < 1 || range.endColumn > lines[range.endLine - 1].length + 1)) ||
          (range.startLine === range.endLine && range.startColumn !== undefined && range.endColumn !== undefined && range.endColumn < range.startColumn)) {
        throw new Error(`Invalid source range: ${binding.key}: ${range.file}`);
      }
      return Object.freeze({ ...range });
    });
    const entry = Object.freeze({ ...binding, ranges: Object.freeze(ranges) });
    const group = index.get(binding.key) ?? [];
    group.push(entry);
    index.set(binding.key, group);
    return entry;
  });
  return {
    files: snapshot,
    bindings: Object.freeze(entries),
    getBindings(key) { return [...(index.get(key) ?? [])]; },
    resolveRanges(keys) {
      return [...new Set(keys)].flatMap(key => {
        const group = index.get(key);
        if (!group) throw new Error(`Unknown source key: ${key}`);
        return group.flatMap(binding => binding.ranges.map(range => ({ ...range })));
      });
    },
  };
}
