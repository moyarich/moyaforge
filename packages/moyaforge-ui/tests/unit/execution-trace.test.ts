import { describe, expect, it, vi } from "vitest";
import {
  createExecution,
  createExecutionController,
  createExecutionFrameBindings,
  createTraceRecorder,
  createTraceSerializer,
  restoreTraceSnapshot,
} from "../../src/components/ExecutionBindings/index.js";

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
      if (typeof root !== "object" || root === null || !("$ref" in root)) throw new Error("Missing root reference");
      const rootNode = snapshot.heap[root.$ref];
      if (rootNode?.kind !== "object") throw new Error("Missing root object");
      const ref = rootNode.properties.node;
      if (typeof ref !== "object" || ref === null || !("$ref" in ref)) throw new Error("Missing node reference");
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
    const snapshot = JSON.parse(JSON.stringify(createTraceSerializer().capture(input)));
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
    const object = { get dangerous(): number { throw new Error("getter executed"); } };
    const result = restoreTraceSnapshot(createTraceSerializer().capture(object)) as { dangerous: unknown };
    expect(result.dangerous).toBeUndefined();
  });
});

describe("execution controller", () => {
  it("supports append, seek, previous, reset and stable subscriptions", () => {
    const recording = createTraceRecorder();
    const frames = [0, 1, 2].map(i => recording.emit({ event: "step", variables: { i } }));
    const controller = createExecutionController();
    let calls = 0;
    const unsubscribe = controller.subscribe(() => { calls++; });
    expect(controller.getSnapshot()).toBe(controller.getSnapshot());
    for (const frame of frames) controller.append(frame);
    expect(controller.getSnapshot().frameCount).toBe(3);
    controller.seek(2);
    expect(controller.getSnapshot().previousFrame?.id).toBe(1);
    controller.previous();
    expect(controller.getSnapshot().index).toBe(1);
    controller.reset();
    expect(controller.getSnapshot().index).toBe(0);
    expect(() => controller.seek(100)).toThrow(RangeError);
    expect(calls).toBeGreaterThan(3);
    unsubscribe();
    controller.dispose();
  });

  it("plays recorded frames without re-running the algorithm", () => {
    vi.useFakeTimers();
    try {
      const recorder = createTraceRecorder();
      const frames = [0, 1, 2].map(i => recorder.emit({ event: "compare", variables: { i } }));
      const controller = createExecutionController(frames, { intervalMs: 10 });
      controller.play();
      vi.advanceTimersByTime(25);
      expect(controller.getSnapshot().index).toBe(2);
      expect(controller.getSnapshot().playing).toBe(false);
      controller.dispose();
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("execution composition", () => {
  it("connects trace recording to the controller and resolves visualizer bindings", () => {
    const execution = createExecution();
    const before = [5, 3];
    execution.emit({ event: "compare", variables: { arr: before, index: 0 }, registryKey: "compare" });
    before.reverse();
    execution.emit({ event: "swap", variables: { arr: before, index: 1 }, registryKey: "swap" });
    const bindings = createExecutionFrameBindings<{ values: number[]; index: number }>({
      controller: execution.controller,
      bindings: {
        values: { expr: "$variables.arr" },
        index: { expr: "$variables.index" },
      },
    });
    expect(bindings.getSnapshot()).toEqual({ status: "ready", props: { values: [5, 3], index: 0 } });
    execution.controller.seek(1);
    expect(bindings.getSnapshot()).toEqual({ status: "ready", props: { values: [3, 5], index: 1 } });
    execution.controller.seek(0);
    expect(bindings.getSnapshot()).toEqual({ status: "ready", props: { values: [5, 3], index: 0 } });
    expect(execution.getRecording().frames).toHaveLength(2);
    bindings.dispose();
    execution.dispose();
  });

  it("does not redispatch runtime emitters during playback", () => {
    const execution = createExecution();
    let metrics = 0;
    const unregister = execution.registerEmitter("metrics", () => { metrics++; });
    execution.emit({ emitter: "metrics", event: "count", variables: {} });
    execution.emit({ event: "step", variables: { i: 1 } });
    execution.emit({ event: "step", variables: { i: 2 } });
    execution.controller.seek(1);
    execution.controller.seek(0);
    expect(metrics).toBe(1);
    expect(execution.getRecording().frames).toHaveLength(2);
    unregister();
    expect(() => execution.emit({ emitter: "metrics", event: "count", variables: {} })).toThrow("Unknown emitter");
    execution.dispose();
  });

  it("can append new frames after an imported recording without duplicate IDs", () => {
    const recording = createTraceRecorder();
    recording.emit({ event: "old", variables: {} });
    const execution = createExecution({ recording: recording.getRecording() });
    const frame = execution.emit({ event: "new", variables: {} });
    expect(frame?.id).toBe(1);
    expect(execution.getRecording().frames.map(entry => entry.id)).toEqual([0, 1]);
    execution.dispose();
  });
});

describe("capture policies", () => {
  it("redacts nested keys without reading accessors and limits collections", () => {
    const execution = createExecution({ capture: { redactKeys: ["secret"], maxEntries: 3, maxStringLength: 5 } });
    execution.emit({ event: "step", variables: {
      nested: { get secret(): string { throw new Error("must not read"); }, visible: "ok" },
      values: [1, 2, 3, 4],
      text: "too long",
    } });
    const snapshot = execution.getRecording().frames[0].variables;
    expect(JSON.stringify(snapshot)).toContain("redacted");
    expect(JSON.stringify(snapshot)).toContain("truncated");
    expect(restoreTraceSnapshot(snapshot)).toMatchObject({
      nested: { secret: undefined, visible: "ok" }, values: [1, 2, 3], text: undefined,
    });
    execution.dispose();
  });

  it("bounds object depth and preserves already captured circular references", () => {
    const root: Record<string, unknown> = {};
    root.self = root;
    root.child = { value: 1 };
    const result = restoreTraceSnapshot(createTraceSerializer({ maxDepth: 0 }).capture(root)) as typeof root;
    expect(result.self).toBe(result);
    expect(result.child).toBeUndefined();
    expect(() => createTraceSerializer({ maxDepth: -1 })).toThrow(RangeError);
  });
});

it("resolves registry expressions for trace and custom emitters", () => {
  const execution = createExecution({ registry: {
    compare: { message: "Compare", value: { expr: "$variables.n" } },
  } });
  let payload: unknown;
  execution.registerEmitter("custom", event => { payload = event.payload; });
  execution.emit({ emitter: "custom", event: "compare", registryKey: "compare", variables: { n: 7 } });
  expect(payload).toEqual({ message: "Compare", value: 7 });
  execution.emit({ event: "compare", registryKey: "compare", variables: { n: 8 } });
  const bindings = createExecutionFrameBindings({
    controller: execution.controller,
    bindings: { value: { expr: "$frame.payload.value" } },
  });
  expect(bindings.getSnapshot()).toEqual({ status: "ready", props: { value: 8 } });
  bindings.dispose();
  execution.dispose();
});

it("resolves developer JSON for automatic frames and preserves payloads across seeks", () => {
  const execution = createExecution({ registry: {
    statement: { message: "Inspect array", values: { expr: "$variables.arr" } },
  } });
  const arr = [2, 1];
  execution.emit({ event: "statement", variables: { arr } });
  arr.reverse();
  execution.emit({ event: "statement", variables: { arr } });
  const bindings = createExecutionFrameBindings({
    controller: execution.controller,
    bindings: { values: { expr: "$frame.payload.values" }, message: { expr: "$frame.payload.message" } },
  });
  expect(bindings.getSnapshot()).toEqual({ status: "ready", props: { values: [2, 1], message: "Inspect array" } });
  execution.controller.next();
  expect(bindings.getSnapshot()).toEqual({ status: "ready", props: { values: [1, 2], message: "Inspect array" } });
  execution.controller.seek(0);
  expect(bindings.getSnapshot()).toEqual({ status: "ready", props: { values: [2, 1], message: "Inspect array" } });
  bindings.dispose();
  execution.dispose();
});

it("captures opaque callable and symbol values without invoking them", () => {
  const callback = vi.fn();
  const value = { callback, token: Symbol("token") };
  expect(() => createTraceSerializer().capture(value)).toThrow();
  const snapshot = createTraceSerializer({ opaqueValues: true }).capture(value);
  expect(JSON.stringify(snapshot)).toContain('"$type":"function"');
  expect(JSON.stringify(snapshot)).toContain('"$type":"symbol"');
  expect(restoreTraceSnapshot(snapshot)).toEqual({ callback: undefined, token: undefined });
  expect(callback).not.toHaveBeenCalled();
});
