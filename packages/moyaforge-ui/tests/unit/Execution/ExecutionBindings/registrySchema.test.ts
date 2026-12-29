import { expect, it } from "vitest";
import { validateRegistry, createExecution, createExecutionFrameBindings } from "../../../../src/components/ExecutionBindings/index.js";

it("rejects registry structures that cannot round-trip through JSON", () => {
  expect(validateRegistry(new Map())).not.toHaveLength(0);
  for (const value of [new Date(), new Map(), new Set(), new Array(3), { [Symbol("key")]: 1 }, Object.assign([1], { extra: 2 })]) {
    expect(validateRegistry({ step: value })).not.toHaveLength(0);
  }
  expect(validateRegistry({ step: { values: [1, 2], value: { expr: "$variables.value" } } })).toEqual([]);
});

it("validates runtime registries and retains the last valid playback registry", () => {
  expect(() => createExecution({ registry: { step: new Map() } })).toThrow("Invalid registry");
  const registry = { step: { value: 1 } };
  const execution = createExecution({ registry });
  const bindings = createExecutionFrameBindings({
    controller: execution.controller,
    registry,
    bindings: { value: { expr: "$registry.step.value" } },
  });
  registry.step.value = 2;
  execution.emit({ event: "step", variables: {} });
  expect(bindings.getSnapshot()).toEqual({ status: "ready", props: { value: 1 } });
  expect(() => bindings.setRegistry({ step: new Set() })).toThrow("Invalid registry");
  expect(bindings.getSnapshot()).toEqual({ status: "ready", props: { value: 1 } });
  bindings.setRegistry(registry);
  expect(bindings.getSnapshot()).toEqual({ status: "ready", props: { value: 2 } });
  bindings.dispose();
  execution.dispose();
});
