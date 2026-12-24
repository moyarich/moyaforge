export interface SourceRange {
  file: string;
  startLine: number;
  endLine: number;
}

/** Compile authoring-only markers into clean source and semantic ranges. */
export function prepareSources<Operation extends string>(
  sources: Readonly<Record<string, string>>,
  operations: readonly Operation[],
) {
  const files: Record<string, string> = {};
  const index = new Map<Operation, SourceRange[]>();
  const allowed = new Set<string>(operations);
  for (const [file, source] of Object.entries(sources)) {
    const found = new Set<string>();
    files[file] = source.split(/\r?\n/).map((line, offset) =>
      line.replace(/\s*\/\* @step:([\w-]+) \*\//g, (_, marker: string) => {
        if (!allowed.has(marker)) throw new Error(`Unknown source marker: ${file}: ${marker}`);
        const operation = marker as Operation;
        found.add(operation);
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
    for (const operation of operations) {
      if (!found.has(operation)) throw new Error(`Missing source marker: ${file}: ${operation}`);
    }
  }
  return {
    files,
    resolveHighlights(active: readonly Operation[]): SourceRange[] {
      return [...new Set(active)].flatMap(operation => {
        const ranges = index.get(operation);
        if (!ranges) throw new Error(`Missing source marker: ${operation}`);
        return ranges.map(range => ({ ...range }));
      });
    },
  };
}
