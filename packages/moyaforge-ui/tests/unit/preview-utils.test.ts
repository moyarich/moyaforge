import { createElement } from "react";
import { expect, test } from "vitest";
import { PreviewContent } from "../../src/components/Preview/PreviewContent.js";
import { isPreviewSlot } from "../../src/components/Preview/previewUtils.js";
import {
  applyReplacements,
  CODE_REPLACEMENTS,
} from "../../src/components/PreviewCode/previewCodeUtils.js";
import {
  previewLanguage,
  resolveLanguage,
  sourceSegments,
} from "../../src/components/HighlightedCode/highlightedCodeUtils.js";
import {
  boundedWidth,
  clamp,
} from "../../src/components/JSXGraphBoard/graphToolbarUtils.js";

test("recognizes authored Preview slots without rendering", () => {
  expect(isPreviewSlot(createElement(PreviewContent))).toBe(true);
  expect(isPreviewSlot(createElement("section"))).toBe(false);
  expect(isPreviewSlot(null)).toBe(false);
});

test("applies portable and ordered display replacements", () => {
  const source = 'import { X } from "../../src/components/X.js";';
  expect(applyReplacements(source, CODE_REPLACEMENTS)).toBe(
    'import { X } from "@/components/ui/X";',
  );
  expect(
    applyReplacements("a a", [
      ["a", "b"],
      [/b/g, "c"],
    ]),
  ).toBe("c c");
});

test("infers grammar and preserves raw Markdown embedded source", () => {
  expect(previewLanguage("Example.TSX")).toBe("tsx");
  expect(previewLanguage("README")).toBe("text");
  expect(resolveLanguage("TS")).toBe("typescript");
  const source = "<style>\r\nbody {}\r\n</style>\r\n";
  const segments = sourceSegments(source, "mdx");
  expect(segments.map(({ lang }) => lang)).toEqual(["mdx", "css", "mdx"]);
  expect(segments.map(({ code }) => code).join("")).toBe(source);
});

test("bounds toolbar coordinates and widths", () => {
  expect(clamp(-1)).toBe(0);
  expect(clamp(2)).toBe(1);
  expect(clamp(Number.NaN)).toBe(0);
  expect(boundedWidth(10, 70, 150)).toBe(70);
  expect(boundedWidth(200, 70, 150)).toBe(150);
});
