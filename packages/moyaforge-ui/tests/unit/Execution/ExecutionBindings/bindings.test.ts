import { describe, expect, it } from "vitest";
import { createExpressionBindings, createPathExpressionProvider } from "../../../../src/components/ExecutionBindings/index.js";

describe("execution bindings", () => {
  it("resolves selected snapshots, supports seeks and disposes subscriptions", () => {
    let current = { variables: { arr: [3, 1], j: 0 } };
    const listeners = new Set<() => void>();
    const source = {
      getSnapshot: () => current,
      subscribe(listener: () => void) {
        listeners.add(listener);
        return () => { listeners.delete(listener); };
      },
    };
    const bindings = createExpressionBindings({
      source,
      bindings: { values: { expr: "$variables.arr" }, index: { expr: "$variables.j" } },
      expressionProvider: createPathExpressionProvider<typeof current>(),
    });
    expect(bindings.getSnapshot()).toEqual({ status: "ready", props: { values: [3, 1], index: 0 } });
    expect(bindings.getSnapshot()).toBe(bindings.getSnapshot());
    current = { variables: { arr: [1, 3], j: 1 } };
    for (const listener of listeners) listener();
    expect(bindings.getSnapshot()).toEqual({ status: "ready", props: { values: [1, 3], index: 1 } });
    bindings.dispose();
    expect(listeners.size).toBe(0);
  });

  it("rejects unsafe paths and never invokes getters", () => {
    const provider = createPathExpressionProvider();
    expect(() => provider.evaluate("$constructor", {})).toThrow();
    expect(() => provider.evaluate("$value", { get value() { throw new Error("getter"); } })).toThrow("Accessor");
    expect(provider.evaluate("$missing", {})).toBeUndefined();
  });

  it("supports trusted custom binding functions and exposes errors", () => {
    const source = { getSnapshot: () => ({ n: 2 }), subscribe: () => () => {} };
    const bindings = createExpressionBindings({ source, bindings: ({ n }) => ({ doubled: n * 2 }) });
    expect(bindings.getSnapshot()).toEqual({ status: "ready", props: { doubled: 4 } });
    bindings.dispose();
    const invalid = createExpressionBindings({ source, bindings: { value: { expr: "$n" } } });
    expect(invalid.getSnapshot().status).toBe("error");
    invalid.dispose();
  });
});
