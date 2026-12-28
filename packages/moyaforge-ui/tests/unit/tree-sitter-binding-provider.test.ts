import { expect, it } from "vitest";
import {
  createTreeSitterBindingProvider,
  createSourceIndex,
  type TreeSitterBindingNode,
} from "../../src/components/SourceBindings/index.js";

it("extracts grammar-recognized comments and disposes the owned tree", async () => {
  const node = (
    type: string,
    text: string,
    start: number,
    end: number,
    previousNamedSibling: TreeSitterBindingNode | null = null,
  ): TreeSitterBindingNode => ({
    type,
    text,
    startPosition: { row: 0, column: start },
    endPosition: { row: 0, column: end },
    namedChildren: [],
    previousNamedSibling,
  });
  const statement = node("assignment", "x = 1", 0, 5);
  const comment = node("comment", "# @step set", 6, 17, statement);
  let disposed = false;
  const provider = createTreeSitterBindingProvider<"set">({
    parse: () => ({
      rootNode: {
        ...node("module", "", 0, 17),
        namedChildren: [statement, comment],
      },
      delete() {
        disposed = true;
      },
    }),
  });
  const result = await provider.extract({ "a.py": "x = 1 # @step set" }, [
    "set",
  ]);
  expect(result.files["a.py"]).toBe("x = 1");
  expect(
    createSourceIndex(result.files, result.bindings).resolveRanges(["set"]),
  ).toEqual([
    { file: "a.py", startLine: 1, endLine: 1, startColumn: 1, endColumn: 6 },
  ]);
  expect(disposed).toBe(true);
});
