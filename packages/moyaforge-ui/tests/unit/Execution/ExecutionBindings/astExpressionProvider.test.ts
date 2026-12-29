import { parseExpression } from "@babel/parser";
import { describe, expect, it } from "vitest";
import {
  createAstExpressionProvider,
  createExecution,
  createExecutionFrameBindings,
} from "../../../../src/components/ExecutionBindings/index.js";

describe("AST expression provider", () => {
  const provider = createAstExpressionProvider({
    parse: (source) => parseExpression(source),
  });
  const context = {
    variables: { arr: [3, 1], j: 0 },
    frame: { event: "swap" },
  };
  it("supports calculated indices, conditions and arithmetic", () => {
    expect(
      provider.evaluate("[$variables.j, $variables.j + 1]", context),
    ).toEqual([0, 1]);
    expect(provider.evaluate("$variables.arr[$variables.j + 1]", context)).toBe(
      1,
    );
    expect(
      provider.evaluate(
        '$frame.event == "swap" ? $variables.arr : []',
        context,
      ),
    ).toEqual([3, 1]);
    expect(provider.evaluate("$variables.missing ?? 0", context)).toBe(0);
  });
  it("short circuits and rejects calls, mutations, unsafe properties and accessors", () => {
    expect(provider.evaluate("false && $variables.j / 0", context)).toBe(false);
    for (const expression of [
      "forbidden()",
      "$variables.j = 2",
      "$variables.constructor",
      "$variables.j++",
    ]) {
      expect(() => provider.evaluate(expression, context)).toThrow();
    }
    expect(() =>
      provider.evaluate("$secret", {
        get secret() {
          throw new Error("getter executed");
        },
      }),
    ).toThrow("Accessor");
    expect(() =>
      createAstExpressionProvider({
        parse: parseExpression,
        maxNodes: 1,
      }).evaluate("1 + 2", {}),
    ).toThrow("budget");
  });
  it("uses the same provider for runtime registry and playback props", () => {
    const execution = createExecution({
      expressionProvider: provider,
      registry: {
        compare: { indices: { expr: "[$variables.j, $variables.j + 1]" } },
      },
    });
    execution.emit({
      event: "compare",
      registryKey: "compare",
      variables: { j: 2 },
    });
    const bindings = createExecutionFrameBindings({
      controller: execution.controller,
      expressionProvider: provider,
      bindings: {
        indices: { expr: "$frame.payload.indices" },
        next: { expr: "$variables.j + 1" },
      },
    });
    expect(bindings.getSnapshot()).toEqual({
      status: "ready",
      props: { indices: [2, 3], next: 3 },
    });
    bindings.dispose();
    execution.dispose();
  });
});

it("resolves AST registry aliases and detects circular dependencies", () => {
  const provider = createAstExpressionProvider({ parse: parseExpression });
  const context = {
    variables: { value: 20 },
    registry: {
      alias: { expr: "$registry.actual + 1" },
      actual: { expr: "$variables.value * 2" },
      a: { expr: "$registry.b" },
      b: { expr: "$registry.a" },
    },
  };
  expect(provider.evaluate("$registry.alias + 1", context)).toBe(42);
  expect(provider.evaluate('get($registry, "alias")', context)).toBe(41);
  expect(() => provider.evaluate("$registry.a", context)).toThrow(
    "Circular registry expression",
  );
  expect(provider.evaluate("$registry.actual", context)).toBe(40);
});
