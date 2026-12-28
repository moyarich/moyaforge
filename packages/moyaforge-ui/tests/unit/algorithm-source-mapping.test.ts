import { describe, expect, it } from "vitest";
import {
  createSourceIndex,
  extractTaggedCommentBindings,
  createTaggedCommentBindingProvider,
  type SourceBindingProvider,
} from "../../src/components/SourceBindings/index.js";
import {
  createTrace,
  operationIds as duplicateOperations,
} from "../../docs/01-components/227-preview-interactive/60-algorithm-examples/40-contains-duplicate/trace.js";
import { annotatedFiles as duplicateSources } from "../../docs/01-components/227-preview-interactive/60-algorithm-examples/40-contains-duplicate/sources.js";
import {
  steps,
  operationIds as listOperations,
} from "../../docs/01-components/227-preview-interactive/60-algorithm-examples/60-linked-list/trace.js";
import { annotatedFiles as listSources } from "../../docs/01-components/227-preview-interactive/60-algorithm-examples/60-linked-list/sources.js";

function prepareSources<Key extends string>(
  files: Readonly<Record<string, string>>,
  keys: readonly Key[],
) {
  const result = extractTaggedCommentBindings(files, keys);
  return createSourceIndex(result.files, result.bindings);
}

describe("semantic algorithm source mapping", () => {
  it("strips markers and preserves line positions after edits", () => {
    const source = prepareSources(
      { "a.py": "# comment\r\nx = 1 # @step set\r\nx += 1 # @step set" },
      ["set"] as const,
    );
    expect(source.files["a.py"]).toBe("# comment\nx = 1\nx += 1");
    expect(source.resolveRanges(["set", "set"])).toEqual([
      { file: "a.py", startLine: 2, endLine: 3 },
    ]);
  });

  it("allows language-specific omissions and protects the index", () => {
    const source = prepareSources(
      { "a.py": "x # @step set", "b.js": "y // @step next" },
      ["set", "next"] as const,
    );
    const ranges = source.resolveRanges(["set"]);
    ranges[0]!.startLine = 99;
    expect(source.resolveRanges(["set"])[0]?.startLine).toBe(1);
    expect(source.resolveRanges(["next"])[0]?.file).toBe("b.js");
  });

  it("rejects unknown and missing markers", () => {
    expect(() =>
      prepareSources({ "a.js": "x // @step typo" }, ["set"]),
    ).toThrow("Unknown source key");
    expect(() => prepareSources({ "a.js": "x" }, ["set"])).toThrow(
      "Missing source key",
    );
  });

  it("maps every contains-duplicate trace branch to displayed source", () => {
    const source = prepareSources(duplicateSources, duplicateOperations);
    for (const [values, result] of [
      [[], false],
      [[1], false],
      [[1, 2], false],
      [[1, 2, 1], true],
    ] as const) {
      const trace = createTrace(values);
      expect(trace.at(-1)?.state.result).toBe(result);
      for (const step of trace) {
        const ranges = source.resolveRanges(step.operations);
        expect(ranges.length).toBeGreaterThan(0);
        for (const range of ranges) {
          expect(range.startLine).toBeGreaterThan(0);
          expect(range.endLine).toBeLessThanOrEqual(
            source.files[range.file]!.split("\n").length,
          );
        }
      }
    }
  });

  it("maps both linked-list steps in every supplied language", () => {
    const source = prepareSources(listSources, listOperations);
    for (const step of steps) {
      expect(
        new Set(
          source.resolveRanges(step.operations).map((range) => range.file),
        ),
      ).toEqual(new Set(Object.keys(listSources)));
    }
  });
});

it("supports asynchronous third-party binding providers", async () => {
  const provider: SourceBindingProvider<"run"> = {
    async extract(files) {
      return {
        files,
        bindings: [
          {
            key: "run",
            ranges: [
              {
                file: "a",
                startLine: 1,
                endLine: 1,
                startColumn: 1,
                endColumn: 2,
              },
            ],
          },
        ],
      };
    },
  };
  const result = await provider.extract({ a: "x" }, ["run"]);
  expect(
    createSourceIndex(result.files, result.bindings).resolveRanges(["run"])[0]
      ?.startColumn,
  ).toBe(1);
  const marker = await createTaggedCommentBindingProvider<"run">().extract(
    { "a.js": "x // @step run" },
    ["run"],
  );
  expect(
    createSourceIndex(marker.files, marker.bindings).resolveRanges(["run"])[0]
      ?.startLine,
  ).toBe(1);
});

it("preserves metadata for repeated keys and ignores quoted comment text", () => {
  const result = extractTaggedCommentBindings(
    {
      "a.py":
        'x = "# @event fake" # @event run {"label":"first"}\ny = 2 # @event run {"label":"second"}',
    },
    ["run"],
    { tag: "event" },
  );
  const index = createSourceIndex(result.files, result.bindings);
  expect(index.getBindings("run").map((binding) => binding.metadata)).toEqual([
    { label: "first" },
    { label: "second" },
  ]);
  expect(index.files["a.py"]).toContain('"# @event fake"');
});
