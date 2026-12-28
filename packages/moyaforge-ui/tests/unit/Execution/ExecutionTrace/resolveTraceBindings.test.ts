import { expect, it } from "vitest";
import { createSourceIndex } from "../../../../src/components/SourceBindings/index.js";
import { resolveTraceBindings } from "../../../../src/components/ExecutionTrace/index.js";

it("resolves frames without changing runtime state or merging metadata", () => {
  const index = createSourceIndex({ "a.ts": "x\ny" }, [
    {
      key: "run",
      ranges: [{ file: "a.ts", startLine: 1, endLine: 1 }],
      metadata: { label: "first" },
    },
    {
      key: "run",
      ranges: [{ file: "a.ts", startLine: 2, endLine: 2 }],
      metadata: { label: "second" },
    },
  ]);
  const state = { count: 1 };
  const trace = [
    { state, operations: ["run", "run"] as const },
    { state, operations: [] as const },
  ];
  const frames = resolveTraceBindings(
    trace,
    index,
    (frame) => frame.operations,
  );
  expect(frames[0]?.state).toBe(state);
  expect(frames[0]?.bindings.map((binding) => binding.metadata?.label)).toEqual(
    ["first", "second"],
  );
  expect(frames[0]?.ranges).toHaveLength(2);
  expect(frames[1]?.ranges).toEqual([]);
  expect(trace[0]).not.toHaveProperty("bindings");
});

it("selects individual bindings and files while preserving recursive execution context", () => {
  const index = createSourceIndex({ "a.py": "x\ny", "b.cs": "x" }, [
    {
      key: "swap",
      id: "save",
      ranges: [
        { file: "a.py", startLine: 1, endLine: 1 },
        { file: "b.cs", startLine: 1, endLine: 1 },
      ],
    },
    {
      key: "swap",
      id: "restore",
      ranges: [{ file: "a.py", startLine: 2, endLine: 2 }],
    },
  ]);
  const refs = [{ key: "swap", file: "a.py", bindingId: "save" }] as const;
  const frames = resolveTraceBindings(
    [
      {
        id: "1",
        context: { invocationId: "root", depth: 0 },
        references: refs,
      },
      {
        id: "2",
        context: {
          invocationId: "child",
          parentInvocationId: "root",
          depth: 1,
        },
        references: refs,
      },
    ],
    index,
    (frame) => frame.references,
  );
  expect(frames.map((frame) => frame.context.invocationId)).toEqual([
    "root",
    "child",
  ]);
  expect(frames[0]?.ranges).toEqual([
    { file: "a.py", startLine: 1, endLine: 1 },
  ]);
  expect(index.resolveReferences(["swap", ...refs]).ranges).toHaveLength(3);
  expect(() =>
    index.resolveReferences([{ key: "swap", bindingId: "missing" }]),
  ).toThrow("Unmatched");
});
