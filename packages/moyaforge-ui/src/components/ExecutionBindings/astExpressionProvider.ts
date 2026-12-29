import { createRegistryResolver, type BindingContext, type ExpressionProvider } from "./bindings.js";

/** Parser injection keeps the evaluator independent of any parser package. */
/** Configuration for an AST-based expression interpreter. */
export interface AstExpressionOptions {
  /** Caller-supplied expression parser; its output must match the supported AST syntax. */
  readonly parse: (expression: string) => unknown;
  /** Maximum AST evaluation work allowed by the provider. */
  readonly maxNodes?: number;
}

type Node = Record<string, unknown>;
function node(value: unknown): Node {
  if (!value || typeof value !== "object")
    throw new Error("Invalid expression AST");
  return value as Node;
}
function property(value: unknown, key: unknown): unknown {
  if (typeof key !== "string" && typeof key !== "number")
    throw new Error("Invalid property key");
  if (["constructor", "prototype", "__proto__"].includes(String(key)))
    throw new Error("Unsafe property");
  if (typeof value === "string")
    return key === "length"
      ? value.length
      : /^\d+$/.test(String(key))
        ? value[Number(key)]
        : undefined;
  if (value === null || typeof value !== "object") return undefined;
  const descriptor = Object.getOwnPropertyDescriptor(value, key);
  if (!descriptor) return undefined;
  if (!("value" in descriptor))
    throw new Error("Accessor properties are not supported");
  return descriptor.value;
}
function number(value: unknown): number {
  if (typeof value !== "number") throw new Error("Expected numeric operand");
  return value;
}

/** Evaluates an allowlisted expression AST, never JavaScript source or arbitrary calls. */
/** Create a bounded AST interpreter for declarative bindings without arbitrary JavaScript execution. */
export function createAstExpressionProvider<C extends object>(
  options: AstExpressionOptions,
): ExpressionProvider<C> & { validate(expression: string): void } {
  const maxNodes = options.maxNodes ?? 256;
  if (!Number.isSafeInteger(maxNodes) || maxNodes < 1)
    throw new RangeError("Invalid expression budget");
  function validateAst(ast: unknown): void {
    let remaining = maxNodes;
    function visit(input: unknown, depth = 0): void {
      if (--remaining < 0 || depth > 64)
        throw new Error("Expression budget exceeded");
      const n = node(input);
      const child = (value: unknown) => visit(value, depth + 1);
      switch (n.type) {
        case "Identifier":
          if (typeof n.name !== "string" || !n.name.startsWith("$"))
            throw new Error("Unknown identifier");
          return;
        case "NumericLiteral":
        case "StringLiteral":
        case "BooleanLiteral":
        case "NullLiteral":
          return;
        case "MemberExpression":
        case "OptionalMemberExpression":
          child(n.object);
          if (n.computed) child(n.property);
          else if (
            ["constructor", "prototype", "__proto__"].includes(
              String(node(n.property).name),
            )
          )
            throw new Error("Unsafe property");
          return;
        case "CallExpression": {
          const callee = node(n.callee);
          const arity =
            callee.name === "size"
              ? 1
              : callee.name === "get" || callee.name === "has"
                ? 2
                : 0;
          if (
            callee.type !== "Identifier" ||
            !arity ||
            !Array.isArray(n.arguments) ||
            n.arguments.length !== arity
          )
            throw new Error("Unsupported expression call or arity");
          n.arguments.forEach(child);
          return;
        }
        case "ArrayExpression":
          if (!Array.isArray(n.elements)) throw new Error("Invalid array");
          n.elements.forEach(child);
          return;
        case "ConditionalExpression":
          child(n.test);
          child(n.consequent);
          child(n.alternate);
          return;
        case "LogicalExpression":
        case "BinaryExpression": {
          const allowed =
            n.type === "LogicalExpression"
              ? ["&&", "||", "??"]
              : [
                  "==",
                  "===",
                  "!=",
                  "!==",
                  "+",
                  "-",
                  "*",
                  "/",
                  "%",
                  "<",
                  "<=",
                  ">",
                  ">=",
                ];
          if (!allowed.includes(String(n.operator)))
            throw new Error("Unsupported operator");
          child(n.left);
          child(n.right);
          return;
        }
        case "UnaryExpression":
          if (!["!", "-", "+"].includes(String(n.operator)))
            throw new Error("Unsupported unary operator");
          child(n.argument);
          return;
        default:
          throw new Error("Unsupported expression node: " + String(n.type));
      }
    }
    visit(ast);
  }
  function parse(expression: string): unknown {
    if (expression.length > 8192) throw new Error("Expression too long");
    return options.parse(expression);
  }
  const active = new Set<string>();
  let remaining = maxNodes;
  const provider: ExpressionProvider<C> & { validate(expression: string): void } = {
    validate(expression) {
      validateAst(parse(expression));
    },
    evaluate(expression, context) {
      if (active.has(expression)) throw new Error("Circular registry expression: " + expression);
      if (active.size >= 64) throw new Error("Registry expression depth exceeded");
      if (active.size === 0) remaining = maxNodes;
      active.add(expression);
      try {
      const ast = parse(expression);
      validateAst(ast);
      const registry = property(context, "registry");
      const bindingContext = context as BindingContext;
      const resolverDescriptor = Object.getOwnPropertyDescriptor(bindingContext, "resolveRegistry");
      if (resolverDescriptor && !("value" in resolverDescriptor))
        throw new Error("Accessor properties are not supported");
      const resolver = (resolverDescriptor?.value as BindingContext["resolveRegistry"] | undefined) ??
        createRegistryResolver(bindingContext, provider as ExpressionProvider<BindingContext>).resolve;
      const read = (target: unknown, key: unknown): unknown => {
        const result = property(target, key);
        return target === registry && registry !== undefined && typeof key === "string" && result !== undefined
          ? resolver(key) : result;
      };
      const visit = (input: unknown, depth = 0): unknown => {
        if (--remaining < 0 || depth > 64)
          throw new Error("Expression budget exceeded");
        const n = node(input);
        const child = (value: unknown) => visit(value, depth + 1);
        switch (n.type) {
          case "Identifier":
            if (typeof n.name !== "string" || !n.name.startsWith("$"))
              throw new Error("Unknown identifier");
            return property(context, n.name.slice(1));
          case "NumericLiteral":
          case "StringLiteral":
          case "BooleanLiteral":
            return n.value;
          case "NullLiteral":
            return null;
          case "OptionalMemberExpression":
          case "MemberExpression":
            return read(
              child(n.object),
              n.computed ? child(n.property) : node(n.property).name,
            );
          case "CallExpression": {
            const callee = node(n.callee);
            if (callee.type !== "Identifier" || !Array.isArray(n.arguments))
              throw new Error("Unsupported expression call");
            const args = n.arguments.map(child);
            const [value, key] = args;
            switch (callee.name) {
              case "size":
                if (args.length !== 1)
                  throw new Error("size expects one argument");
                if (typeof value === "string" || Array.isArray(value))
                  return value.length;
                if (value instanceof Map)
                  return Object.getOwnPropertyDescriptor(
                    Map.prototype,
                    "size",
                  )!.get!.call(value);
                if (value instanceof Set)
                  return Object.getOwnPropertyDescriptor(
                    Set.prototype,
                    "size",
                  )!.get!.call(value);
                if (value && typeof value === "object")
                  return Object.keys(value).length;
                return 0;
              case "get":
                if (args.length !== 2)
                  throw new Error("get expects two arguments");
                return value instanceof Map
                  ? Map.prototype.get.call(value, key)
                  : read(value, key);
              case "has":
                if (args.length !== 2)
                  throw new Error("has expects two arguments");
                if (value instanceof Map)
                  return Map.prototype.has.call(value, key);
                if (value instanceof Set)
                  return Set.prototype.has.call(value, key);
                if (typeof key !== "string" && typeof key !== "number")
                  throw new Error("Invalid property key");
                if (
                  ["constructor", "prototype", "__proto__"].includes(
                    String(key),
                  )
                )
                  throw new Error("Unsafe property");
                if (typeof value === "string")
                  return Object.hasOwn(Object(value), key);
                return (
                  value !== null &&
                  typeof value === "object" &&
                  Object.hasOwn(value, key)
                );
              default:
                throw new Error("Unsupported expression function");
            }
          }
          case "ArrayExpression":
            if (!Array.isArray(n.elements)) throw new Error("Invalid array");
            return n.elements.map(child);
          case "ConditionalExpression":
            return child(n.test) ? child(n.consequent) : child(n.alternate);
          case "LogicalExpression": {
            const left = child(n.left);
            switch (n.operator) {
              case "&&":
                return left && child(n.right);
              case "||":
                return left || child(n.right);
              case "??":
                return left ?? child(n.right);
              default:
                throw new Error("Unsupported logical operator");
            }
          }
          case "UnaryExpression": {
            const value = child(n.argument);
            switch (n.operator) {
              case "!":
                return !value;
              case "-":
                return -number(value);
              case "+":
                return number(value);
              default:
                throw new Error("Unsupported unary operator");
            }
          }
          case "BinaryExpression": {
            const a = child(n.left),
              b = child(n.right);
            switch (n.operator) {
              case "==":
              case "===":
                return a === b;
              case "!=":
              case "!==":
                return a !== b;
              case "+":
                return typeof a === "string" && typeof b === "string"
                  ? a + b
                  : number(a) + number(b);
              case "-":
                return number(a) - number(b);
              case "*":
                return number(a) * number(b);
              case "/":
                return number(a) / number(b);
              case "%":
                return number(a) % number(b);
              case "<":
                return number(a) < number(b);
              case "<=":
                return number(a) <= number(b);
              case ">":
                return number(a) > number(b);
              case ">=":
                return number(a) >= number(b);
              default:
                throw new Error("Unsupported binary operator");
            }
          }
          default:
            throw new Error("Unsupported expression node: " + String(n.type));
        }
      };
      return visit(ast);
      } finally {
        active.delete(expression);
      }
    },
  };
  return provider;
}
