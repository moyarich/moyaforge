import type { SourceRange, SourceBindingResult, SourceBindingProvider } from "./types.js";

/** Compile authoring-only markers into clean source and semantic ranges. */
export function extractMarkerBindings<Key extends string>(
  sources: Readonly<Record<string, string>>,
  operations: readonly Key[],
): SourceBindingResult<Key> {
  const files: Record<string, string> = {};
  const index = new Map<Key, SourceRange[]>();
  const allowed = new Set<string>(operations);
  for (const [file, source] of Object.entries(sources)) {
    files[file] = source.split(/\r?\n/).map((line, offset) =>
      line.replace(/\s*\/\* @step:([\w-]+) \*\//g, (_, marker: string) => {
        if (!allowed.has(marker)) throw new Error(`Unknown source marker: ${file}: ${marker}`);
        const operation = marker as Key;
        const ranges = index.get(operation) ?? [];
        const previous = ranges[ranges.length - 1];
        if (previous?.file === file && previous.endLine === offset) {
          previous.endLine = offset + 1;
        } else if (previous?.file !== file || previous.endLine !== offset + 1) {
          ranges.push({ file, startLine: offset + 1, endLine: offset + 1 });
        }
        index.set(operation, ranges);
        return "";
      }),
    ).join("\n");
  }
  for (const operation of operations) {
    if (!index.has(operation)) throw new Error(`Missing source marker: ${operation}`);
  }
  return { files, bindings: [...index].map(([key, ranges]) => ({ key, ranges })) };
}

export function createMarkerBindingProvider<Key extends string>(): SourceBindingProvider<Key> {
  return { extract: extractMarkerBindings };
}
