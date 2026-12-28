import { expect, it } from "vitest";
import {
  cases,
  createTrace,
} from "../../docs/01-components/227-preview-interactive/60-algorithm-examples/70-dynamic-array/trace.js";

for (const test of cases)
  it(test.name, () => {
    const steps = createTrace(test);
    expect(steps.at(-1)?.state.outputs).toEqual(test.expected);
    for (const { state } of steps)
      expect(state.values.length).toBeLessThanOrEqual(state.capacity);
  });
it("copies into a separate backing array before replacing it", () => {
  const steps = createTrace(cases[0]!);
  expect(
    steps.find((step) => step.operations.includes("allocate"))?.state.pending,
  ).toEqual([null, null]);
  expect(
    steps.find((step) => step.operations.includes("copy"))?.state.pending,
  ).toEqual([10, null]);
});
