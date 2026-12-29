import { expect, it } from "vitest";
import { createExecution, createExecutionFrameBindings, createRegistryResolver, createPathExpressionProvider, loadRegistryDocument, restoreTraceSnapshot, type BindingContext } from "../../../../src/components/ExecutionBindings/index.js";

it("loads portable registries and resolves dependencies", () => {
  const registry = loadRegistryDocument({ version: 1, entries: {
    a: { expr: "$registry.b" }, b: { expr: "$variables.value" },
  } });
  const context: BindingContext = { registry, variables: { value: 7 } };
  const resolver = createRegistryResolver(context, createPathExpressionProvider());
  expect(resolver.resolve("a")).toBe(7);
  expect(() => loadRegistryDocument({ version: 2, entries: {} })).toThrow();
});

it("retains entry arguments and filters recorded variables", () => {
  const execution = createExecution({ capture: { includeVariables: ["keep"] } });
  const args = { value: [1] };
  const id = execution.enterCall("visit", args);
  args.value.push(2);
  execution.emit({ event: "visit", variables: { keep: 1, omit: 2 } });
  execution.exitCall(id);
  const frame = execution.getRecording().frames[0];
  expect(restoreTraceSnapshot(frame.stack![0].arguments!)).toEqual({ value: [1] });
  expect(restoreTraceSnapshot(frame.variables)).toEqual({ keep: 1 });
  execution.dispose();
});

it("rejects mutations of projected collections", () => {
  const execution = createExecution();
  execution.emit({ event: "step", variables: { map: new Map([["a", 1]]), set: new Set([1]), date: new Date(0) } });
  const bindings = createExecutionFrameBindings({
    controller: execution.controller,
    bindings: (context) => context.variables,
  });
  const snapshot = bindings.getSnapshot();
  if (snapshot.status !== "ready") throw snapshot.error;
  const map = snapshot.props.map as Map<string, number>;
  expect(map.get("a")).toBe(1);
  expect(() => map.set("b", 2)).toThrow();
  expect(() => (snapshot.props.set as Set<number>).add(2)).toThrow();
  expect(() => (snapshot.props.date as Date).setTime(1)).toThrow();
  bindings.dispose();
  execution.dispose();
});
