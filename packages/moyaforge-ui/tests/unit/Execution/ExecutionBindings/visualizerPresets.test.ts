import { describe, expect, it } from "vitest";
import {
  createExecution,
  createExecutionFrameBindings,
  createVisualizerBindings,
  visualizerPresets,
} from "../../../../src/components/ExecutionBindings/index.js";

describe("visualizer presets", () => {
  it("allows overrides without changing the original preset", () => {
    const bindings = createVisualizerBindings("array", {
      values: { expr: "$variables.items" },
      activeIndex: 1,
    });
    expect(bindings).toEqual({
      values: { expr: "$variables.items" },
      activeIndex: 1,
    });
    expect(visualizerPresets.array.bindings.values).toEqual({
      expr: "$variables.arr",
    });
  });
  it("projects recorded graph state and supports independent consumers", () => {
    const execution = createExecution();
    execution.emit({
      event: "settle",
      variables: {
        graph: { A: [] },
        dist: new Map([["A", 0]]),
        visited: new Set(["A"]),
        current: "A",
      },
    });
    const graph = createExecutionFrameBindings({
      controller: execution.controller,
      bindings: createVisualizerBindings("graph"),
    });
    const stack = createExecutionFrameBindings({
      controller: execution.controller,
      bindings: createVisualizerBindings("callStack"),
    });
    const graphSnapshot = graph.getSnapshot();
    expect(graphSnapshot.status).toBe("ready");
    if (graphSnapshot.status !== "ready") throw graphSnapshot.error;
    const props = graphSnapshot.props as {
      graph: { A: unknown[] };
      current: string;
      distances: Map<string, number>;
      visited: Set<string>;
    };
    expect(props.graph).toEqual({ A: [] });
    expect(props.current).toBe("A");
    // Immutable Map/Set proxies preserve collection behavior but cannot be
    // deep-equaled as native collections (their internal slots are protected).
    const distances = props.distances;
    const visited = props.visited;
    expect(distances instanceof Map).toBe(true);
    expect([...distances]).toEqual([["A", 0]]);
    expect(visited instanceof Set).toBe(true);
    expect([...visited]).toEqual(["A"]);
    expect(() => distances.set("B", 1)).toThrow("Immutable binding collection");
    expect(() => visited.add("B")).toThrow("Immutable binding collection");
    expect(stack.getSnapshot()).toEqual({
      status: "ready",
      props: { calls: [] },
    });
    graph.dispose();
    stack.dispose();
    execution.dispose();
  });
  it("accepts application-defined presets", () => {
    expect(
      createVisualizerBindings({
        bindings: { matrix: { expr: "$variables.dp" } },
      }),
    ).toEqual({ matrix: { expr: "$variables.dp" } });
  });
});
