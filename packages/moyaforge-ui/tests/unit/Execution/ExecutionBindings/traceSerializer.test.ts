import { describe, expect, it, vi } from "vitest";
import {
  createExecution,
  createTraceSerializer,
  restoreTraceSnapshot,
} from "../../../../src/components/ExecutionBindings/index.js";

describe("trace serialization", () => {
  it("captures a circular graph without invoking accessors and preserves identity across frames", () => {
    const serializer = createTraceSerializer();
    const node: { value: number; next?: unknown } = { value: 10 };
    node.next = node;
    const first = serializer.capture({ node });
    node.value = 20;
    const second = serializer.capture({ node });
    expect(() => JSON.stringify(first)).not.toThrow();
    const left = restoreTraceSnapshot(JSON.parse(JSON.stringify(first))) as {
      node: { value: number; next: unknown };
    };
    const right = restoreTraceSnapshot(second) as { node: { value: number } };
    expect(left.node.value).toBe(10);
    expect(left.node.next).toBe(left.node);
    expect(right.node.value).toBe(20);
    const getNodeRef = (snapshot: typeof first) => {
      const root = snapshot.root;
      if (typeof root !== "object" || root === null || !("$ref" in root))
        throw new Error("Missing root reference");
      const rootNode = snapshot.heap[root.$ref];
      if (rootNode?.kind !== "object") throw new Error("Missing root object");
      const ref = rootNode.properties.node;
      if (typeof ref !== "object" || ref === null || !("$ref" in ref))
        throw new Error("Missing node reference");
      return ref.$ref;
    };
    expect(getNodeRef(first)).toBe(getNodeRef(second));
  });

  it("round-trips Maps, Sets and special values", () => {
    const key = { name: "node" };
    const input = {
      distances: new Map([[key, Infinity]]),
      visited: new Set([key]),
      nan: NaN,
      negative: -Infinity,
      zero: -0,
      missing: undefined,
      big: 23n,
      timestamp: new Date("2022-01-01T00:00:00.000Z"),
    };
    const snapshot = JSON.parse(
      JSON.stringify(createTraceSerializer().capture(input)),
    );
    const result = restoreTraceSnapshot(snapshot) as typeof input;
    const decodedKey = result.visited.values().next().value;
    expect(result.distances.get(decodedKey!)).toBe(Infinity);
    expect(Number.isNaN(result.nan)).toBe(true);
    expect(result.negative).toBe(-Infinity);
    expect(Object.is(result.zero, -0)).toBe(true);
    expect(result.missing).toBeUndefined();
    expect(result.big).toBe(23n);
    expect(result.timestamp.toISOString()).toBe("2022-01-01T00:00:00.000Z");
  });

  it("never evaluates accessor properties during capture", () => {
    const object = {
      get dangerous(): number {
        throw new Error("getter executed");
      },
    };
    const result = restoreTraceSnapshot(
      createTraceSerializer().capture(object),
    ) as { dangerous: unknown };
    expect(result.dangerous).toBeUndefined();
  });
});

describe("capture policies", () => {
  it("redacts nested keys without reading accessors and limits collections", () => {
    const execution = createExecution({
      capture: { redactKeys: ["secret"], maxEntries: 3, maxStringLength: 5 },
    });
    execution.emit({
      event: "step",
      variables: {
        nested: {
          get secret(): string {
            throw new Error("must not read");
          },
          visible: "ok",
        },
        values: [1, 2, 3, 4],
        text: "too long",
      },
    });
    const snapshot = execution.getRecording().frames[0].variables;
    expect(JSON.stringify(snapshot)).toContain("redacted");
    expect(JSON.stringify(snapshot)).toContain("truncated");
    expect(restoreTraceSnapshot(snapshot)).toMatchObject({
      nested: { secret: undefined, visible: "ok" },
      values: [1, 2, 3],
      text: undefined,
    });
    execution.dispose();
  });

  it("bounds object depth and preserves already captured circular references", () => {
    const root: Record<string, unknown> = {};
    root.self = root;
    root.child = { value: 1 };
    const result = restoreTraceSnapshot(
      createTraceSerializer({ maxDepth: 0 }).capture(root),
    ) as typeof root;
    expect(result.self).toBe(result);
    expect(result.child).toBeUndefined();
    expect(() => createTraceSerializer({ maxDepth: -1 })).toThrow(RangeError);
  });
});

it("captures opaque callable and symbol values without invoking them", () => {
  const callback = vi.fn();
  const value = { callback, token: Symbol("token") };
  expect(() => createTraceSerializer().capture(value)).toThrow();
  const snapshot = createTraceSerializer({ opaqueValues: true }).capture(value);
  expect(JSON.stringify(snapshot)).toContain('"$type":"function"');
  expect(JSON.stringify(snapshot)).toContain('"$type":"symbol"');
  expect(restoreTraceSnapshot(snapshot)).toEqual({
    callback: undefined,
    token: undefined,
  });
  expect(callback).not.toHaveBeenCalled();
});

it("rejects malformed serialized graph data before restoration", () => {
  const invalid = [
    { root: { $type: "unknown" }, heap: {} },
    { root: { $type: "bigint", value: "invalid" }, heap: {} },
    { root: { $ref: "missing" }, heap: {} },
    { root: null, heap: { a: { kind: "unknown" } } },
    { root: null, heap: { a: { kind: "map", entries: [[1]] } } },
    { root: null, heap: { a: { kind: "date", time: "invalid" } } },
    { root: null, heap: { a: { kind: "array", items: {} } } },
  ];
  for (const snapshot of invalid) {
    expect(() =>
      restoreTraceSnapshot(
        { ...snapshot, truncatedEntries: [] } as Parameters<typeof restoreTraceSnapshot>[0],
      ),
    ).toThrow();
  }
});

it("records collection entry truncation without changing restored values", () => {
  const serializer = createTraceSerializer({ maxEntries: 1 });
  for (const input of [
    [1, 2],
    { a: 1, b: 2 },
    new Map([["a", 1], ["b", 2]]),
    new Set([1, 2]),
  ]) {
    const snapshot = serializer.capture(input);
    expect(snapshot.truncatedEntries).toEqual([
      (snapshot.root as { $ref: string }).$ref,
    ]);
    expect(Object.isFrozen(snapshot.truncatedEntries)).toBe(true);
    expect(() =>
      restoreTraceSnapshot(JSON.parse(JSON.stringify(snapshot))),
    ).not.toThrow();
  }
  expect(serializer.capture([1]).truncatedEntries).toEqual([]);
  expect(() => restoreTraceSnapshot({ root: null, heap: {} } as Parameters<typeof restoreTraceSnapshot>[0])).toThrow("Invalid trace snapshot");
  expect(() =>
    restoreTraceSnapshot({ root: null, heap: {}, truncatedEntries: ["missing"] }),
  ).toThrow("Invalid trace snapshot");
});

it("redacts array indices without invoking accessors", () => {
  const getter = vi.fn(() => "secret");
  const input = ["secret", "visible"];
  Object.defineProperty(input, "0", { get: getter });
  const snapshot = createTraceSerializer({ redactKeys: ["0"] }).capture(input);
  expect(JSON.stringify(snapshot)).toContain('"$type":"redacted"');
  expect(restoreTraceSnapshot(snapshot)).toEqual([undefined, "visible"]);
  expect(getter).not.toHaveBeenCalled();
});
