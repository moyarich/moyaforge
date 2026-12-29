import { expect, it } from "vitest";
import { createExecution, createExecutionFrameBindings } from "../../../../src/components/ExecutionBindings/index.js";

it("projects arbitrary captured graph data on direct and reverse seeks", () => {
  const execution = createExecution();
  execution.emit({ event: "visit", variables: { distances: [0, 4], active: 0 } });
  execution.emit({ event: "visit", variables: { distances: [0, 2], active: 1 } });
  const bindings = createExecutionFrameBindings({
    controller: execution.controller,
    bindings: { distances: { expr: "$variables.distances" } },
    transform: (resolved, context) => ({
      nodes: (resolved as { distances: number[] }).distances.map((distance, id) => ({
        id, distance, active: id === context.variables.active,
      })),
    }),
  });
  const initial = bindings.getSnapshot();
  execution.controller.seek(1);
  expect(bindings.getSnapshot()).toEqual({ status: "ready", props: { nodes: [
    { id: 0, distance: 0, active: false },
    { id: 1, distance: 2, active: true },
  ] } });
  execution.controller.previous();
  expect(bindings.getSnapshot()).toEqual(initial);
  bindings.dispose();
  execution.dispose();
});
