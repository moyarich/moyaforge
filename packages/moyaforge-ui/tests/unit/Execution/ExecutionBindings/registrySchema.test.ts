import { expect, it } from "vitest";
import { validateRegistry } from "../../../../src/components/ExecutionBindings/index.js";

it("rejects registry structures that cannot round-trip through JSON", () => {
  expect(validateRegistry(new Map())).not.toHaveLength(0);
  for (const value of [new Date(), new Map(), new Set(), new Array(3), { [Symbol("key")]: 1 }, Object.assign([1], { extra: 2 })]) {
    expect(validateRegistry({ step: value })).not.toHaveLength(0);
  }
  expect(validateRegistry({ step: { values: [1, 2], value: { expr: "$variables.value" } } })).toEqual([]);
});
