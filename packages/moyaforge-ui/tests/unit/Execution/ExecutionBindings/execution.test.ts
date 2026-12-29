import { describe, expect, it, vi } from "vitest";
import {
  createExecution,
  createExecutionController,
  createExecutionFrameBindings,
  createTraceRecorder,
} from "../../../../src/components/ExecutionBindings/index.js";

describe("execution controller", () => {
  it("supports append, seek, previous, reset and stable subscriptions", () => {
    const recording = createTraceRecorder();
    const frames = [0, 1, 2].map((i) =>
      recording.emit({ event: "step", variables: { i } }),
    );
    const controller = createExecutionController();
    let calls = 0;
    const unsubscribe = controller.subscribe(() => {
      calls++;
    });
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
      const frames = [0, 1, 2].map((i) =>
        recorder.emit({ event: "compare", variables: { i } }),
      );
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
    execution.emit({
      event: "compare",
      variables: { arr: before, index: 0 },
      registryKey: "compare",
    });
    before.reverse();
    execution.emit({
      event: "swap",
      variables: { arr: before, index: 1 },
      registryKey: "swap",
    });
    const bindings = createExecutionFrameBindings<{
      values: number[];
      index: number;
    }>({
      controller: execution.controller,
      bindings: {
        values: { expr: "$variables.arr" },
        index: { expr: "$variables.index" },
      },
    });
    expect(bindings.getSnapshot()).toEqual({
      status: "ready",
      props: { values: [5, 3], index: 0 },
    });
    execution.controller.seek(1);
    expect(bindings.getSnapshot()).toEqual({
      status: "ready",
      props: { values: [3, 5], index: 1 },
    });
    execution.controller.seek(0);
    expect(bindings.getSnapshot()).toEqual({
      status: "ready",
      props: { values: [5, 3], index: 0 },
    });
    expect(execution.getRecording().frames).toHaveLength(2);
    bindings.dispose();
    execution.dispose();
  });

  it("does not redispatch runtime emitters during playback", () => {
    const execution = createExecution();
    let metrics = 0;
    const unregister = execution.registerEmitter("metrics", () => {
      metrics++;
    });
    execution.emit({ emitter: "metrics", event: "count", variables: {} });
    execution.emit({ event: "step", variables: { i: 1 } });
    execution.emit({ event: "step", variables: { i: 2 } });
    execution.controller.seek(1);
    execution.controller.seek(0);
    expect(metrics).toBe(1);
    expect(execution.getRecording().frames).toHaveLength(2);
    unregister();
    expect(() =>
      execution.emit({ emitter: "metrics", event: "count", variables: {} }),
    ).toThrow("Unknown emitter");
    execution.dispose();
  });

  it("can append new frames after an imported recording without duplicate IDs", () => {
    const recording = createTraceRecorder();
    recording.emit({ event: "old", variables: {} });
    const execution = createExecution({ recording: recording.getRecording() });
    const frame = execution.emit({ event: "new", variables: {} });
    expect(frame?.id).toBe(1);
    expect(execution.getRecording().frames.map((entry) => entry.id)).toEqual([
      0, 1,
    ]);
    execution.dispose();
  });
});

it("resolves registry expressions for trace and custom emitters", () => {
  const execution = createExecution({
    registry: {
      compare: { message: "Compare", value: { expr: "$variables.n" } },
    },
  });
  let payload: unknown;
  execution.registerEmitter("custom", (event) => {
    payload = event.payload;
  });
  execution.emit({
    emitter: "custom",
    event: "compare",
    registryKey: "compare",
    variables: { n: 7 },
  });
  expect(payload).toEqual({ message: "Compare", value: 7 });
  execution.emit({
    event: "compare",
    registryKey: "compare",
    variables: { n: 8 },
  });
  const bindings = createExecutionFrameBindings({
    controller: execution.controller,
    bindings: { value: { expr: "$frame.payload.value" } },
  });
  expect(bindings.getSnapshot()).toEqual({
    status: "ready",
    props: { value: 8 },
  });
  bindings.dispose();
  execution.dispose();
});

it("resolves developer JSON for automatic frames and preserves payloads across seeks", () => {
  const execution = createExecution({
    registry: {
      statement: {
        message: "Inspect array",
        values: { expr: "$variables.arr" },
      },
    },
  });
  const arr = [2, 1];
  execution.emit({ event: "statement", variables: { arr } });
  arr.reverse();
  execution.emit({ event: "statement", variables: { arr } });
  const bindings = createExecutionFrameBindings({
    controller: execution.controller,
    bindings: {
      values: { expr: "$frame.payload.values" },
      message: { expr: "$frame.payload.message" },
    },
  });
  expect(bindings.getSnapshot()).toEqual({
    status: "ready",
    props: { values: [2, 1], message: "Inspect array" },
  });
  execution.controller.next();
  expect(bindings.getSnapshot()).toEqual({
    status: "ready",
    props: { values: [1, 2], message: "Inspect array" },
  });
  execution.controller.seek(0);
  expect(bindings.getSnapshot()).toEqual({
    status: "ready",
    props: { values: [2, 1], message: "Inspect array" },
  });
  bindings.dispose();
  execution.dispose();
});

describe("recording import identity", () => {
  it("continues frame and call IDs after a JSON round trip with sparse IDs", () => {
    const recorder = createTraceRecorder(40);
    recorder.emit({
      event: "original",
      variables: { value: 1 },
      stack: [{ id: 90, name: "original" }],
    });
    const recording = JSON.parse(
      JSON.stringify(recorder.getRecording()),
    ) as ReturnType<typeof recorder.getRecording>;
    const execution = createExecution({ recording });
    const id = execution.enterCall("continued");
    expect(id).toBe(91);
    const frame = execution.emit({
      event: "continued",
      variables: { value: 2 },
    });
    expect(frame?.id).toBe(41);
    expect(frame?.stack?.[0].id).toBe(91);
    execution.exitCall(id);
    execution.controller.seek(1);
    expect(execution.controller.getSnapshot().frame?.id).toBe(41);
    execution.controller.previous();
    expect(execution.controller.getSnapshot().frame?.id).toBe(40);
    expect(execution.getRecording().frames.map((item) => item.id)).toEqual([
      40, 41,
    ]);
    execution.dispose();
  });

  it("rejects duplicate imported frame IDs", () => {
    const recorder = createTraceRecorder();
    const frame = recorder.emit({ event: "step", variables: {} });
    expect(() =>
      createExecution({ recording: { version: 1, frames: [frame, frame] } }),
    ).toThrow("Recording frame IDs");
  });
});

it("detaches imported recording frames and freezes nested snapshots", () => {
  const recorder = createTraceRecorder();
  recorder.emit({ event: "step", variables: { value: 1 } });
  const recording = JSON.parse(
    JSON.stringify(recorder.getRecording()),
  ) as ReturnType<typeof recorder.getRecording>;
  const execution = createExecution({ recording });
  const frame = execution.controller.getSnapshot().frame!;
  expect(frame).not.toBe(recording.frames[0]);
  expect(Object.isFrozen(frame)).toBe(true);
  expect(Object.isFrozen(frame.variables.heap)).toBe(true);
  expect(Object.isFrozen(Object.values(frame.variables.heap)[0])).toBe(true);
  Reflect.set(recording.frames[0], "event", "changed");
  expect(frame.event).toBe("step");
  execution.dispose();
});

it("rejects imported snapshots with dangling references", () => {
  expect(() =>
    createExecution({
      recording: {
        version: 1,
        frames: [{
          id: 0,
          event: "step",
          variables: { root: { $ref: "missing" }, heap: {} },
        }],
      },
    }),
  ).toThrow("Unknown trace reference");
});

describe("registry definition safety", () => {
  it("rejects circular registry definitions", () => {
    const entry: Record<string, unknown> = {};
    entry.self = entry;
    const execution = createExecution({ registry: { step: entry } });
    expect(() => execution.emit({ event: "step", variables: {} })).toThrow(
      "Circular binding definition",
    );
    expect(execution.getRecording().frames).toHaveLength(0);
    execution.dispose();
  });

  it("rejects nested accessors without invoking them", () => {
    const getter = vi.fn(() => 42);
    const entry = Object.defineProperty({}, "value", {
      enumerable: true,
      get: getter,
    });
    const execution = createExecution({ registry: { step: entry } });
    expect(() => execution.emit({ event: "step", variables: {} })).toThrow(
      "Binding accessors are not supported",
    );
    expect(getter).not.toHaveBeenCalled();
    execution.dispose();
  });

  it("allows shared acyclic definitions", () => {
    const shared = { expr: "$variables.value" };
    const execution = createExecution({
      registry: { step: { first: shared, second: shared } },
    });
    expect(execution.emit({ event: "step", variables: { value: 42 } })).toBeDefined();
    execution.dispose();
  });
});

it("updates playback inputs independently without emitting or moving frames", () => {
  const execution = createExecution();
  execution.emit({ event: "step", variables: { value: 1 } });
  execution.emit({ event: "step", variables: { value: 2 } });
  execution.controller.seek(1);
  const definition = {
    value: { expr: "$variables.value" },
    label: { expr: "$registry.label" },
    theme: { expr: "$context.theme" },
  };
  const first = createExecutionFrameBindings({
    controller: execution.controller,
    bindings: definition,
    registry: { label: "first" },
    context: { theme: "light" },
  });
  const second = createExecutionFrameBindings({
    controller: execution.controller,
    bindings: definition,
    registry: { label: "second" },
    context: { theme: "dark" },
  });
  const listener = vi.fn();
  const unsubscribe = first.subscribe(listener);
  const other = second.getSnapshot();
  first.setRegistry({ label: "updated" });
  first.setContext({ theme: "dark" });
  expect(first.getSnapshot()).toEqual({
    status: "ready",
    props: { value: 2, label: "updated", theme: "dark" },
  });
  expect(second.getSnapshot()).toBe(other);
  expect(listener).toHaveBeenCalledTimes(2);
  expect(execution.controller.getSnapshot().index).toBe(1);
  expect(execution.getRecording().frames).toHaveLength(2);
  execution.controller.previous();
  expect(first.getSnapshot()).toMatchObject({
    props: { value: 1, label: "updated" },
  });
  unsubscribe();
  first.dispose();
  second.dispose();
  execution.dispose();
});

it("exposes consistent source and frame variable namespaces", () => {
  const definition = {
    value: { expr: "$frame.variables.value" },
    line: { expr: "$source.line" },
  };
  const execution = createExecution({ registry: { step: definition } });
  execution.emit({
    event: "step",
    variables: { value: 42 },
    source: { file: "example.ts", line: 3, column: 1 },
  });
  const bindings = createExecutionFrameBindings({
    controller: execution.controller,
    bindings: {
      ...definition,
      direct: { expr: "$variables.value" },
      recorded: { expr: "$frame.payload.value" },
    },
  });
  expect(bindings.getSnapshot()).toEqual({
    status: "ready",
    props: { value: 42, line: 3, direct: 42, recorded: 42 },
  });
  bindings.dispose();
  execution.dispose();
});

it("resolves consumer input and context during recording and playback", () => {
  const definition = {
    size: { expr: "$input.size" },
    label: { expr: "$context.label" },
  };
  const input = { size: 5 };
  const execution = createExecution({
    input,
    context: { label: "recording" },
    registry: { step: definition },
  });
  execution.emit({ event: "step", variables: {} });
  const bindings = createExecutionFrameBindings({
    controller: execution.controller,
    input,
    context: { label: "playback" },
    bindings: {
      ...definition,
      recorded: { expr: "$frame.payload.label" },
      recordedSize: { expr: "$frame.payload.size" },
    },
  });
  expect(bindings.getSnapshot()).toEqual({
    status: "ready",
    props: {
      size: 5,
      label: "playback",
      recorded: "recording",
      recordedSize: 5,
    },
  });
  bindings.dispose();
  execution.dispose();
});

it("resolves previous recorded values independently of playback position", () => {
  const execution = createExecution({
    registry: {
      step: { previous: { expr: "$previous.variables.value" } },
    },
  });
  for (const value of [1, 2, 3]) {
    execution.emit({ event: "step", variables: { value } });
  }
  execution.controller.seek(0);
  execution.emit({ event: "step", variables: { value: 4 } });
  const bindings = createExecutionFrameBindings({
    controller: execution.controller,
    bindings: {
      recorded: { expr: "$frame.payload.previous" },
      previous: { expr: "$previous.variables.value" },
    },
  });
  expect(bindings.getSnapshot()).toMatchObject({
    props: { recorded: undefined, previous: undefined },
  });
  execution.controller.seek(3);
  expect(bindings.getSnapshot()).toEqual({
    status: "ready",
    props: { recorded: 3, previous: 3 },
  });
  const resumed = createExecution({
    recording: execution.getRecording(),
    registry: {
      step: { previous: { expr: "$previous.variables.value" } },
    },
  });
  resumed.emit({ event: "step", variables: { value: 5 } });
  const resumedBindings = createExecutionFrameBindings({
    controller: resumed.controller,
    bindings: { previous: { expr: "$frame.payload.previous" } },
  });
  resumed.controller.seek(4);
  expect(resumedBindings.getSnapshot()).toEqual({
    status: "ready",
    props: { previous: 4 },
  });
  resumedBindings.dispose();
  resumed.dispose();
  bindings.dispose();
  execution.dispose();
});

it("resolves chained registry expressions and rejects dependency cycles", () => {
  const execution = createExecution({
    registry: {
      step: { value: { expr: "$registry.alias" } },
      alias: { expr: "$registry.actual" },
      actual: { expr: "$variables.value" },
      cycle: { expr: "$registry.other" },
      other: { expr: "$registry.cycle" },
      invalid: { value: { expr: "$registry.cycle" } },
    },
  });
  execution.emit({ event: "step", variables: { value: 42 } });
  const bindings = createExecutionFrameBindings({
    controller: execution.controller,
    bindings: { value: { expr: "$frame.payload.value" } },
  });
  expect(bindings.getSnapshot()).toEqual({
    status: "ready",
    props: { value: 42 },
  });
  expect(() => execution.emit({ event: "invalid", variables: {} })).toThrow(
    "Circular registry expression",
  );
  expect(execution.getRecording().frames).toHaveLength(1);
  bindings.dispose();
  execution.dispose();
});

it("isolates custom emitter failures only when an error observer is supplied", () => {
  const error = new Error("emitter failed");
  const onEmitterError = vi.fn();
  const execution = createExecution({ onEmitterError });
  execution.registerEmitter("custom", () => { throw error; });
  expect(() =>
    execution.emit({ emitter: "custom", event: "step", variables: {} }),
  ).not.toThrow();
  expect(onEmitterError).toHaveBeenCalledWith(
    error, "custom", expect.objectContaining({ event: "step" }),
  );
  execution.emit({ event: "next", variables: { value: 1 } });
  expect(execution.getRecording().frames).toHaveLength(1);
  execution.dispose();

  const strict = createExecution();
  strict.registerEmitter("custom", () => { throw error; });
  expect(() =>
    strict.emit({ emitter: "custom", event: "step", variables: {} }),
  ).toThrow("emitter failed");
  strict.dispose();
});

it("persists initial input independently of mutations and resumes it from JSON", () => {
  const input = { values: [1, 2] };
  const registry = { step: { first: { expr: "$input.values[0]" } } };
  const execution = createExecution({ input, registry });
  input.values[0] = 99;
  execution.emit({ event: "step", variables: {} });
  const recording = JSON.parse(JSON.stringify(execution.getRecording())) as
    ReturnType<typeof execution.getRecording>;
  expect(recording.input).toBeDefined();
  const resumed = createExecution({ recording, registry });
  resumed.emit({ event: "step", variables: {} });
  const bindings = createExecutionFrameBindings({
    controller: resumed.controller,
    bindings: { first: { expr: "$frame.payload.first" } },
  });
  resumed.controller.seek(1);
  expect(bindings.getSnapshot()).toEqual({
    status: "ready",
    props: { first: 1 },
  });
  bindings.dispose();
  resumed.dispose();
  execution.dispose();
});

it("automatically exposes recorded input to playback bindings", () => {
  const execution = createExecution({ input: { value: 10 } });
  execution.emit({ event: "step", variables: {} });
  const resumed = createExecution({
    recording: JSON.parse(JSON.stringify(execution.getRecording())),
  });
  const bindings = createExecutionFrameBindings({
    controller: resumed.controller,
    bindings: { value: { expr: "$input.value" } },
  });
  const override = createExecutionFrameBindings({
    controller: resumed.controller,
    input: { value: 20 },
    bindings: { value: { expr: "$input.value" } },
  });
  expect(bindings.getSnapshot()).toMatchObject({ props: { value: 10 } });
  expect(override.getSnapshot()).toMatchObject({ props: { value: 20 } });
  bindings.dispose();
  override.dispose();
  resumed.dispose();
  execution.dispose();
});

it("detaches and freezes plain playback props while preserving shared references", () => {
  const shared = { values: [1, 2] };
  const context = { first: shared, second: shared };
  const execution = createExecution();
  const bindings = createExecutionFrameBindings({
    controller: execution.controller,
    context,
    bindings: { data: { expr: "$context" } },
  });
  const snapshot = bindings.getSnapshot();
  expect(snapshot.status).toBe("ready");
  if (snapshot.status !== "ready") throw new Error("Expected ready bindings");
  const props = snapshot.props as { data: typeof context };
  expect(Object.isFrozen(snapshot)).toBe(true);
  expect(Object.isFrozen(props.data.first.values)).toBe(true);
  expect(props.data.first).toBe(props.data.second);
  expect(props.data.first).not.toBe(shared);
  shared.values.push(3);
  expect(props.data.first.values).toEqual([1, 2]);
  expect(bindings.getSnapshot()).toBe(snapshot);
  bindings.dispose();
  execution.dispose();
});
