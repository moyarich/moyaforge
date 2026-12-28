import { describe, expect, it } from "vitest";
import { parseExpression } from "@babel/parser";
import {
  createTraceSerializer,
  createAstExpressionProvider,
  evaluateRegistryEntry,
  testRegistry,
  validateRegistry,
  type BindingContext,
} from "../../../../src/components/ExecutionBindings/index.js";

describe("standalone registry testing", () => {
  const provider = createAstExpressionProvider<BindingContext>({
    parse: parseExpression,
  });
  const registry = {
    compare: {
      count: { expr: "size($variables.arr)" },
      active: { expr: "$variables.j + 1" },
    },
  };
  const context = { variables: { arr: [5, 2, 4], j: 1 } };
  it("evaluates without execution", () => {
    expect(
      evaluateRegistryEntry(registry, "compare", context, provider),
    ).toEqual({ count: 3, active: 2 });
    expect(
      testRegistry(
        registry,
        [
          {
            name: "compare",
            registryKey: "compare",
            context,
            expected: { count: 3, active: 2 },
          },
        ],
        provider,
      )[0].passed,
    ).toBe(true);
  });
  it("reports malformed wrappers and cycles", () => {
    expect(validateRegistry(registry)).toEqual([]);
    expect(validateRegistry({ bad: { expr: 2 } })[0].path).toBe("$.bad");
    const cycle: Record<string, unknown> = {};
    cycle.self = cycle;
    expect(validateRegistry({ cycle })).not.toEqual([]);
  });
  it("supports native collection queries", () => {
    const context = {
      variables: { dist: new Map([["A", 3]]), visited: new Set(["A"]) },
    };
    expect(provider.evaluate('get($variables.dist, "A")', context)).toBe(3);
    expect(provider.evaluate('has($variables.visited, "A")', context)).toBe(
      true,
    );
    expect(provider.evaluate("size($variables.visited)", context)).toBe(1);
  });
});

describe("expression capability validation", () => {
  const provider = createAstExpressionProvider<BindingContext>({
    parse: parseExpression,
  });
  it("rejects unsupported operations even in unreachable branches", () => {
    const expression = "true ? 1 : $variables.arr.push(2)";
    expect(() => provider.validate(expression)).toThrow();
    expect(() => provider.evaluate(expression, { variables: {} })).toThrow();
    expect(
      validateRegistry(
        { unused: { expr: expression } },
        { parseExpression: provider.validate },
      )[0].path,
    ).toBe("$.unused.expr");
  });
  it("distinguishes missing properties from undefined values", () => {
    expect(
      provider.evaluate('has($variables, "present")', {
        variables: { present: undefined },
      }),
    ).toBe(true);
    expect(
      provider.evaluate('has($variables, "missing")', { variables: {} }),
    ).toBe(false);
  });
});

describe("graph registry fixtures", () => {
  const registry = { graph: { expr: "$variables.graph" } };
  it("compares circular graphs and detects differing collection values", () => {
    const graph: { self?: unknown; distances: Map<string, number> } = {
      distances: new Map([["A", 3]]),
    };
    graph.self = graph;
    const serializer = createTraceSerializer();
    const context = { variables: { graph } };
    const fixture = {
      name: "cycle",
      registryKey: "graph",
      context,
      expected: graph,
      contextSnapshot: serializer.capture(context),
      expectedSnapshot: serializer.capture(graph),
    };
    expect(testRegistry(registry, [fixture])[0].passed).toBe(true);
    expect(
      testRegistry(registry, [
        {
          ...fixture,
          expectedSnapshot: serializer.capture({
            distances: new Map([["A", 4]]),
          }),
        },
      ])[0].passed,
    ).toBe(false);
  });
});
