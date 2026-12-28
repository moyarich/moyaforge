import type {
  SourceBinding,
  SourceIndex,
  SourceRange,
  SourceReference,
  ResolvedSourceReferences,
} from "./types.js";

export function createSourceIndex<Key extends string, Metadata = unknown>(
  files: Readonly<Record<string, string>>,
  bindings: readonly SourceBinding<Key, Metadata>[],
): SourceIndex<Key, Metadata> {
  const snapshot = Object.freeze({ ...files });
  const index = new Map<Key, SourceBinding<Key, Metadata>[]>();
  const ids = new Set<string>();
  const entries = bindings.map((binding) => {
    if (!binding.ranges.length)
      throw new Error("Empty source binding: " + binding.key);
    if (binding.id !== undefined) {
      if (!binding.id.trim()) throw new Error("Empty binding id");
      for (const file of new Set(binding.ranges.map((range) => range.file))) {
        const identity = JSON.stringify([binding.key, file, binding.id]);
        if (ids.has(identity))
          throw new Error("Duplicate binding id: " + binding.id);
        ids.add(identity);
      }
    }
    const ranges = binding.ranges.map((range) => {
      const lines = snapshot[range.file]?.split(/\r?\n/);
      if (
        !Object.hasOwn(snapshot, range.file) ||
        !lines ||
        !Number.isInteger(range.startLine) ||
        !Number.isInteger(range.endLine) ||
        range.startLine < 1 ||
        range.endLine < range.startLine ||
        range.endLine > lines.length ||
        (range.startColumn !== undefined &&
          (!Number.isInteger(range.startColumn) ||
            range.startColumn < 1 ||
            range.startColumn > lines[range.startLine - 1].length + 1)) ||
        (range.endColumn !== undefined &&
          (!Number.isInteger(range.endColumn) ||
            range.endColumn < 1 ||
            range.endColumn > lines[range.endLine - 1].length + 1)) ||
        (range.startLine === range.endLine &&
          range.startColumn !== undefined &&
          range.endColumn !== undefined &&
          range.endColumn < range.startColumn)
      ) {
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
  function resolveReferences(
    references: readonly SourceReference<Key>[],
  ): ResolvedSourceReferences<Key, Metadata> {
    const selected = new Map<SourceBinding<Key, Metadata>, Set<SourceRange>>();
    for (const reference of references) {
      const ref =
        typeof reference === "string" ? { key: reference } : reference;
      const group = index.get(ref.key);
      if (!group) throw new Error("Unknown source key: " + ref.key);
      let matched = false;
      for (const binding of group) {
        if (
          "bindingId" in ref &&
          ref.bindingId !== undefined &&
          binding.id !== ref.bindingId
        )
          continue;
        const ranges = binding.ranges.filter(
          (range) =>
            !("file" in ref) ||
            ref.file === undefined ||
            range.file === ref.file,
        );
        if (!ranges.length) continue;
        matched = true;
        const set = selected.get(binding) ?? new Set<SourceRange>();
        for (const range of ranges) set.add(range);
        selected.set(binding, set);
      }
      if (!matched)
        throw new Error("Unmatched source reference: " + JSON.stringify(ref));
    }
    const bindings = [...selected].map(([binding, ranges]) => ({
      ...binding,
      ranges: [...ranges].map((range) => ({ ...range })),
    }));
    const unique = new Map<string, SourceRange>();
    for (const binding of bindings)
      for (const range of binding.ranges) {
        const identity = JSON.stringify([
          range.file,
          range.startLine,
          range.endLine,
          range.startColumn,
          range.endColumn,
        ]);
        if (!unique.has(identity)) unique.set(identity, { ...range });
      }
    return { bindings, ranges: [...unique.values()] };
  }
  return {
    files: snapshot,
    bindings: Object.freeze(entries),
    getBindings(key) {
      return [...(index.get(key) ?? [])];
    },
    resolveRanges(keys) {
      return resolveReferences(keys).ranges;
    },
    resolveReferences,
  };
}
