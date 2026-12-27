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

export interface RegistryDiagnostic {
  readonly path: string;
  readonly message: string;
}

/** Validates JSON structure without executing expressions or invoking accessors. */
export function validateRegistry(registry: unknown, options: { readonly parseExpression?: (expression: string) => unknown } = {}): readonly RegistryDiagnostic[] {
  const errors: RegistryDiagnostic[] = [];
  const active = new WeakSet<object>();
  const visit = (value: unknown, path: string, depth: number): void => {
    if (depth > 64) { errors.push({ path, message: "Registry nesting limit exceeded" }); return; }
    if (value === null || typeof value === "string" || typeof value === "boolean" || (typeof value === "number" && Number.isFinite(value))) return;
    if (!value || typeof value !== "object") { errors.push({ path, message: "Expected JSON-compatible value" }); return; }
    if (active.has(value)) { errors.push({ path, message: "Circular registry definition" }); return; }
    active.add(value);
    const descriptors = Object.getOwnPropertyDescriptors(value);
    if (!Array.isArray(value) && Object.hasOwn(descriptors, "expr")) {
      const expr = descriptors.expr;
      if (Object.keys(descriptors).length !== 1 || !("value" in expr) || typeof expr.value !== "string" || !expr.value.trim()) errors.push({ path, message: "Expression wrapper must contain only a nonempty expr string" });
      else if (options.parseExpression) {
        try { options.parseExpression(expr.value); }
        catch (error) { errors.push({ path: path + ".expr", message: String(error) }); }
      }
    } else {
      for (const [key, descriptor] of Object.entries(descriptors)) {
        if (Array.isArray(value) && key === "length") continue;
        if (!("value" in descriptor)) errors.push({ path: path + "." + key, message: "Accessors are not supported" });
        else visit(descriptor.value, path + "." + key, depth + 1);
      }
    }
    active.delete(value);
  };
  if (!registry || typeof registry !== "object" || Array.isArray(registry)) return [{ path: "$", message: "Registry must be a JSON object" }];
  for (const [key, descriptor] of Object.entries(Object.getOwnPropertyDescriptors(registry))) {
    if (!("value" in descriptor)) errors.push({ path: "$." + key, message: "Accessors are not supported" });
    else visit(descriptor.value, "$." + key, 0);
  }
  return errors;
}
