import { resolveBindingDefinition, createPathExpressionProvider, type BindingContext, type ExpressionProvider } from "./bindings.js";

export function evaluateRegistryEntry(registry: Readonly<Record<string, unknown>>, key: string, context: BindingContext, provider: ExpressionProvider<BindingContext> = createPathExpressionProvider<BindingContext>()): unknown {
  const entry = Object.getOwnPropertyDescriptor(registry, key);
  if (!entry || !("value" in entry)) throw new Error("Unknown registry entry: " + key);
  return resolveBindingDefinition(entry.value, { ...context, registry }, provider);
}

export interface RegistryTestCase {
  readonly name: string;
  readonly registryKey: string;
  readonly context: BindingContext;
  readonly expected: unknown;
}

function equal(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (!a || !b || typeof a !== "object" || typeof b !== "object" || Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a) && Array.isArray(b) && a.length !== b.length) return false;
  const x = a as Record<string, unknown>, y = b as Record<string, unknown>;
  return Object.keys(x).length === Object.keys(y).length && Object.keys(x).every(key => Object.hasOwn(y, key) && equal(x[key], y[key]));
}

/** JSON-compatible fixtures; no algorithm execution or controller required. */
export function testRegistry(registry: Readonly<Record<string, unknown>>, tests: readonly RegistryTestCase[], provider?: ExpressionProvider<BindingContext>) {
  return tests.map(test => {
    try {
      const actual = evaluateRegistryEntry(registry, test.registryKey, test.context, provider);
      return { name: test.name, passed: equal(actual, test.expected), actual, expected: test.expected };
    } catch (error) {
      return { name: test.name, passed: false, error: String(error), expected: test.expected };
    }
  });
}
