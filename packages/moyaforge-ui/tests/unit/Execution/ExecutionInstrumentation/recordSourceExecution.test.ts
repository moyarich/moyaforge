import { parse, parseExpression } from "@babel/parser";
import { transform } from "sucrase";
import { describe, expect, it } from "vitest";
import { recordSourceExecution } from "../../../../src/components/ExecutionInstrumentation/index.js";
import {
  createAstExpressionProvider,
  createVisualizerBindings,
} from "../../../../src/components/ExecutionBindings/index.js";

describe("source execution composition", () => {
  it("records actual source and shares expression configuration with bindings", async () => {
    const recording = await recordSourceExecution({
      source: `export function sort(arr: number[]) {
        for (let j = 0; j < arr.length - 1; j++) {
          // @emit("trace", $registry.compare)
          if (arr[j] > arr[j + 1]) [arr[j], arr[j + 1]] = [arr[j + 1], arr[j]];
        }
        return arr;
      }`,
      parse: (source) =>
        parse(source, { sourceType: "module", plugins: ["typescript"] }),
      execution: {
        expressionProvider: createAstExpressionProvider({
          parse: parseExpression,
        }),
        registry: {
          compare: { indices: { expr: "[$variables.j, $variables.j + 1]" } },
        },
      },
      run(code, runtime) {
        const exports: Record<string, unknown> = {};
        new Function(
          "exports",
          "__moyaTrace",
          transform(code, { transforms: ["typescript", "imports"] }).code,
        )(exports, runtime);
        return (exports.sort as (arr: number[]) => number[])([3, 1, 2]);
      },
    });
    expect(recording.result).toEqual([1, 2, 3]);
    const bindings = recording.bind({
      bindings: createVisualizerBindings("array", {
        indices: { expr: "$frame.payload.indices" },
      }),
    });
    expect(bindings.getSnapshot()).toEqual({
      status: "ready",
      props: { values: [3, 1, 2], indices: [0, 1] },
    });
    recording.execution.controller.next();
    expect(bindings.getSnapshot()).toEqual({
      status: "ready",
      props: { values: [1, 3, 2], indices: [1, 2] },
    });
    bindings.dispose();
    recording.execution.dispose();
  });
});
