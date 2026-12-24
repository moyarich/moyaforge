const anchors: Record<string, Record<string, string>> = {
  "Solution.cs": {
    "guard": "if (nums.Length < 2) return false;",
    "initialize": "HashSet<int> seen = new();",
    "iterate": "foreach (int num in nums)",
    "add": "if (!seen.Add(num))",
    "duplicate": "return true;",
    "unique": "return false;"
  }
};

/** Resolve semantic operations against the current source, using one-based lines. */
export function resolveHighlights(files: Readonly<Record<string, string>>, operations: readonly string[]) {
  return Object.entries(files).flatMap(([file, source]) => operations.map((operation) => {
    const anchor = anchors[file]?.[operation];
    const matches = source.split(/\r?\n/).flatMap((line, index) => line.trim() === anchor ? [index + 1] : []);
    if (matches.length !== 1) throw new Error(`Expected one source anchor for ${file}: ${operation}`);
    return { file, startLine: matches[0], endLine: matches[0] };
  }));
}
