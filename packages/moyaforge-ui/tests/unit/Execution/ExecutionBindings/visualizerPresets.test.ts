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
    expect(graph.getSnapshot()).toEqual({
      status: "ready",
      props: {
        graph: { A: [] },
        distances: new Map([["A", 0]]),
        visited: new Set(["A"]),
        current: "A",
      },
    });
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
