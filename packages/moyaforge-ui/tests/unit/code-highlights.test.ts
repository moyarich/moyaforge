import { describe, expect, it } from "vitest";
import {
  highlightLine,
  splitHighlightedToken,
  type CodeHighlight,
} from "../../src/components/HighlightedCode/highlightedCodeUtils.js";

const range: CodeHighlight = {
  file: "algorithm.ts",
  startLine: 2,
  endLine: 3,
  startColumn: 3,
  endColumn: 4,
};

describe("source highlights", () => {
  it("selects inclusive line ranges", () => {
    expect(highlightLine([range], 1)).toEqual([]);
    expect(highlightLine([range], 2)).toEqual([range]);
    expect(highlightLine([range], 3)).toEqual([range]);
    expect(highlightLine([range], 4)).toEqual([]);
  });

  it("splits the first and last lines at exclusive column boundaries", () => {
    expect(splitHighlightedToken("abcdef", 1, 2, [range])).toEqual([
      { text: "ab", className: undefined },
      { text: "cdef", className: "mf-code-highlight-inline" },
    ]);
    expect(splitHighlightedToken("abcdef", 1, 3, [range])).toEqual([
      { text: "abc", className: "mf-code-highlight-inline" },
      { text: "def", className: undefined },
    ]);
  });

  it("preserves text and combines overlapping custom classes", () => {
    const ranges = [
      { ...range, className: "first" },
      { ...range, startColumn: 4, className: "second" },
    ];
    const pieces = splitHighlightedToken("abcdef", 1, 2, ranges);
    expect(pieces.map((piece) => piece.text).join("")).toBe("abcdef");
    expect(pieces.at(-1)?.className).toBe(
      "mf-code-highlight-inline first second",
    );
  });

  it("does not split tokens for whole-line highlights", () => {
    expect(
      splitHighlightedToken("abc", 1, 2, [
        { file: "algorithm.ts", startLine: 2, endLine: 2 },
      ]),
    ).toEqual([{ text: "abc", className: undefined }]);
  });

  it("clears inline styling when the ranges are removed", () => {
    expect(splitHighlightedToken("abc", 1, 2, [])).toEqual([
      { text: "abc", className: undefined },
    ]);
  });
});
