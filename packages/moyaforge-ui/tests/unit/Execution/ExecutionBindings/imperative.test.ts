import { expect, it, vi } from "vitest";
import { connectImperativeBindings, createExecution, createExecutionFrameBindings } from "../../../../src/components/ExecutionBindings/index.js";

it("updates an imperative renderer on direct and reverse seeks and disconnects", () => {
  const execution = createExecution();
  for (const value of [1, 2, 3]) execution.emit({ event: "step", variables: { value } });
  const bindings = createExecutionFrameBindings({
    controller: execution.controller,
    bindings: { value: { expr: "$variables.value" } },
  });
  const update = vi.fn();
  const disconnect = connectImperativeBindings(bindings, { update });
  execution.controller.seek(2);
  execution.controller.previous();
  expect(update.mock.calls).toEqual([[{ value: 1 }], [{ value: 3 }], [{ value: 2 }]]);
  disconnect();
  disconnect();
  execution.controller.seek(0);
  expect(update).toHaveBeenCalledTimes(3);
  bindings.dispose();
  execution.dispose();
});

it("resolves binding arrays with multi-digit indices", () => {
  const execution = createExecution();
  const values = Array.from({ length: 12 }, (_, index) => index);
  const bindings = createExecutionFrameBindings({
    controller: execution.controller,
    bindings: { values },
  });
  expect(bindings.getSnapshot()).toEqual({ status: "ready", props: { values } });
  bindings.dispose();
  execution.dispose();
});
