import { freezeJson } from "./freezeJson.js";
import {
  restoreTraceSnapshot,
  type SerializedSnapshot,
} from "./traceSerializer.js";
import {
  resolveBindingDefinition,
  createPathExpressionProvider,
  type BindingContext,
  type ExpressionProvider,
} from "./bindings.js";

/** Resolve a registry entry against a supplied context without executing an algorithm. */
export function evaluateRegistryEntry(
  registry: Readonly<Record<string, unknown>>,
  key: string,
  context: BindingContext,
  provider: ExpressionProvider<BindingContext> = createPathExpressionProvider<BindingContext>(),
): unknown {
  const entry = Object.getOwnPropertyDescriptor(registry, key);
  if (!entry || !("value" in entry))
    throw new Error("Unknown registry entry: " + key);
  return resolveBindingDefinition(
    entry.value,
    { ...context, registry },
    provider,
  );
}

/** Expected registry output for a synthetic or captured context. */
export interface RegistryTestCase {
  readonly name: string;
  /** Registry entry to evaluate in this test case. */
  readonly registryKey: string;
  /** Synthetic expression context used instead of running an algorithm. */
  readonly context: BindingContext;
  /** Expected resolved entry value. */
  readonly expected: unknown;
  /** Optional serialized context for portable tests. */
  readonly contextSnapshot?: SerializedSnapshot;
  /** Optional serialized expected result for graph-aware tests. */
  readonly expectedSnapshot?: SerializedSnapshot;
}

function equal(
  a: unknown,
  b: unknown,
  seen = new Map<object, object>(),
  reverse = new Map<object, object>(),
): boolean {
  if (Object.is(a, b)) return true;
  if (
    !a ||
    !b ||
    typeof a !== "object" ||
    typeof b !== "object" ||
    Array.isArray(a) !== Array.isArray(b)
  )
    return false;
  if (seen.has(a) || reverse.has(b))
    return seen.get(a) === b && reverse.get(b) === a;
  seen.set(a, b);
  reverse.set(b, a);
  const compare = (x: unknown, y: unknown) => equal(x, y, seen, reverse);
  if (a instanceof Date || b instanceof Date)
    return (
      a instanceof Date &&
      b instanceof Date &&
      Object.is(a.getTime(), b.getTime())
    );
  if (a instanceof Map || b instanceof Map) {
    if (!(a instanceof Map) || !(b instanceof Map) || a.size !== b.size)
      return false;
    const entries = [...b];
    return [...a].every(
      ([key, value], i) =>
        compare(key, entries[i][0]) && compare(value, entries[i][1]),
    );
  }
  if (a instanceof Set || b instanceof Set) {
    if (!(a instanceof Set) || !(b instanceof Set) || a.size !== b.size)
      return false;
    const values = [...b];
    return [...a].every((value, i) => compare(value, values[i]));
  }
  if (Array.isArray(a) && Array.isArray(b) && a.length !== b.length)
    return false;
  const x = a as Record<string, unknown>,
    y = b as Record<string, unknown>;
  return (
    Object.keys(x).length === Object.keys(y).length &&
    Object.keys(x).every(
      (key) => Object.hasOwn(y, key) && compare(x[key], y[key]),
    )
  );
}

/** JSON-compatible fixtures; no algorithm execution or controller required. */
/** Evaluate developer-authored registry test cases independently of algorithm execution. */
export function testRegistry(
  registry: Readonly<Record<string, unknown>>,
  tests: readonly RegistryTestCase[],
  provider?: ExpressionProvider<BindingContext>,
) {
  return tests.map((test) => {
    try {
      const context = test.contextSnapshot
        ? (restoreTraceSnapshot(test.contextSnapshot) as BindingContext)
        : test.context;
      const expected = test.expectedSnapshot
        ? restoreTraceSnapshot(test.expectedSnapshot)
        : test.expected;
      const actual = evaluateRegistryEntry(
        registry,
        test.registryKey,
        context,
        provider,
      );
      return {
        name: test.name,
        passed: equal(actual, expected),
        actual,
        expected,
      };
    } catch (error) {
      return {
        name: test.name,
        passed: false,
        error: String(error),
        expected: test.expected,
      };
    }
  });
}

/** Schema validation diagnostic with a property path and explanatory message. */
export interface RegistryDiagnostic {
  readonly path: string;
  readonly message: string;
}

/** Validates JSON structure without executing expressions or invoking accessors. */
/** Inspect declarative registry data and return diagnostics for unsupported values or malformed expressions. */
export function validateRegistry(
  registry: unknown,
  options: { readonly parseExpression?: (expression: string) => unknown } = {},
): readonly RegistryDiagnostic[] {
  const errors: RegistryDiagnostic[] = [];
  const active = new WeakSet<object>();
  const visit = (value: unknown, path: string, depth: number): void => {
    if (depth > 64) {
      errors.push({ path, message: "Registry nesting limit exceeded" });
      return;
    }
    if (
      value === null ||
      typeof value === "string" ||
      typeof value === "boolean" ||
      (typeof value === "number" && Number.isFinite(value))
    )
      return;
    if (!value || typeof value !== "object") {
      errors.push({ path, message: "Expected JSON-compatible value" });
      return;
    }
    const prototype = Object.getPrototypeOf(value);
    if (!Array.isArray(value) && prototype !== Object.prototype && prototype !== null) {
      errors.push({ path, message: "Expected plain JSON object" });
      return;
    }
    if (Object.getOwnPropertySymbols(value).length)
      errors.push({ path, message: "Symbol properties are not JSON-compatible" });
    if (Array.isArray(value)) {
      const indices = Object.keys(value);
      if (indices.length !== value.length || indices.some((key) =>
        !/^(0|[1-9][0-9]*)$/.test(key) || Number(key) >= value.length))
        errors.push({ path, message: "Expected dense JSON array without extra properties" });
    }
    if (active.has(value)) {
      errors.push({ path, message: "Circular registry definition" });
      return;
    }
    active.add(value);
    const descriptors = Object.getOwnPropertyDescriptors(value);
    if (!Array.isArray(value) && Object.keys(descriptors).length === 1 && Object.hasOwn(descriptors, "expr")) {
      const expr = descriptors.expr;
      if (
        Object.keys(descriptors).length !== 1 ||
        !("value" in expr) ||
        typeof expr.value !== "string" ||
        !expr.value.trim()
      )
        errors.push({
          path,
          message:
            "Expression wrapper must contain only a nonempty expr string",
        });
      else if (options.parseExpression) {
        try {
          options.parseExpression(expr.value);
        } catch (error) {
          errors.push({ path: path + ".expr", message: String(error) });
        }
      }
    } else {
      for (const [key, descriptor] of Object.entries(descriptors)) {
        if (Array.isArray(value) && key === "length") continue;
        if (!("value" in descriptor))
          errors.push({
            path: path + "." + key,
            message: "Accessors are not supported",
          });
        else visit(descriptor.value, path + "." + key, depth + 1);
      }
    }
    active.delete(value);
  };
  if (!registry || typeof registry !== "object" || Array.isArray(registry))
    return [{ path: "$", message: "Registry must be a JSON object" }];
  const prototype = Object.getPrototypeOf(registry);
  if (prototype !== Object.prototype && prototype !== null)
    return [{ path: "$", message: "Registry must be a plain JSON object" }];
  if (Object.getOwnPropertySymbols(registry).length)
    errors.push({ path: "$", message: "Symbol properties are not JSON-compatible" });
  for (const [key, descriptor] of Object.entries(
    Object.getOwnPropertyDescriptors(registry),
  )) {
    if (!("value" in descriptor))
      errors.push({ path: "$." + key, message: "Accessors are not supported" });
    else visit(descriptor.value, "$." + key, 0);
  }
  return errors;
}

/** Optional portable document format; ordinary runtime registries remain unwrapped. */
export interface RegistryDocumentV1 {
  /** Registry document schema version. */
  readonly version: 1;
  /** Algorithm-independent declarative registry entries. */
  readonly entries: Readonly<Record<string, unknown>>;
}

/** Explicit loader avoids ambiguity with registry entries named version or entries. */
/** Validate and load a versioned registry document. Unsupported versions throw. */
export function loadRegistryDocument(document: unknown): RegistryDocumentV1["entries"] {
  if (!document || typeof document !== "object" || Array.isArray(document))
    throw new Error("Invalid registry document");
  const version = Object.getOwnPropertyDescriptor(document, "version");
  const entries = Object.getOwnPropertyDescriptor(document, "entries");
  if (!version || !("value" in version) || version.value !== 1)
    throw new Error("Unsupported registry document version");
  if (!entries || !("value" in entries))
    throw new Error("Invalid registry document entries");
  return prepareRegistry(entries.value);
}

/** Single validation and immutable-copy boundary for runtime and portable registries. */
export function prepareRegistry(registry: unknown): Readonly<Record<string, unknown>> {
  const diagnostics = validateRegistry(registry);
  if (diagnostics.length)
    throw new Error("Invalid registry: " + diagnostics.map(({ path, message }) => path + ": " + message).join("; "));
  const clone = JSON.parse(JSON.stringify(registry)) as Record<string, unknown>;
  freezeJson(clone);
  return clone;
}
