/** Strip authoring markers and index their one-based display lines. */
export function prepareSources(sources: Readonly<Record<string, string>>) {
  const files: Record<string, string> = {};
  const index = new Map<string, { file: string; startLine: number; endLine: number }[]>();
  for (const [file, source] of Object.entries(sources)) {
    files[file] = source.split(/\r?\n/).map((line, offset) => line.replace(/\s*\/\* @step:([\w-]+) \*\//g, (_, operation: string) => {
      const ranges = index.get(operation) ?? [];
      ranges.push({ file, startLine: offset + 1, endLine: offset + 1 });
      index.set(operation, ranges);
      return "";
    })).join("\n");
  }
  return { files, resolveHighlights(operations: readonly string[]) {
    return operations.flatMap(operation => {
      const ranges = index.get(operation);
      if (!ranges) throw new Error(`Missing source marker: ${operation}`);
      return ranges;
    });
  } };
}
