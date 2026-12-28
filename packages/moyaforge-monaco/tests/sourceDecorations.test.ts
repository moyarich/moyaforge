import { expect, it } from "vitest";
import { createSourceDecorations } from "../src/components/MonacoEditorReact/sourceDecorations.js";

it("groups native decorations by file and preserves Monaco options", () => {
  const result = createSourceDecorations([
    {
      ranges: [
        { file: "a.py", startLine: 2, endLine: 2 },
        {
          file: "b.ts",
          startLine: 1,
          endLine: 1,
          startColumn: 2,
          endColumn: 4,
        },
      ],
      options: { hoverMessage: { value: "step" } },
    },
  ]);
  expect(result["a.py"]?.[0]?.options.isWholeLine).toBe(true);
  expect(result["b.ts"]?.[0]?.range.startColumn).toBe(2);
  expect(result["b.ts"]?.[0]?.options.hoverMessage).toEqual({ value: "step" });
});
