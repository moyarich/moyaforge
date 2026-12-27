import type { ExpressionProvider } from "./bindings.js";

/** Parser injection keeps the evaluator independent of any parser package. */
export interface AstExpressionOptions {
  readonly parse: (expression: string) => unknown;
  readonly maxNodes?: number;
}

type Node = Record<string, unknown>;
function node(value: unknown): Node {
  if (!value || typeof value !== "object") throw new Error("Invalid expression AST");
  return value as Node;
}
function property(value: unknown, key: unknown): unknown {
  if (typeof key !== "string" && typeof key !== "number") throw new Error("Invalid property key");
  if (["constructor", "prototype", "__proto__"].includes(String(key))) throw new Error("Unsafe property");
  if (typeof value === "string") return key === "length" ? value.length : /^\d+$/.test(String(key)) ? value[Number(key)] : undefined;
  if (value === null || typeof value !== "object") return undefined;
  const descriptor = Object.getOwnPropertyDescriptor(value, key);
  if (!descriptor) return undefined;
  if (!("value" in descriptor)) throw new Error("Accessor properties are not supported");
  return descriptor.value;
}
function number(value: unknown): number {
  if (typeof value !== "number") throw new Error("Expected numeric operand");
  return value;
}

/** Evaluates an allowlisted expression AST, never JavaScript source or arbitrary calls. */
export function createAstExpressionProvider<C extends object>(options: AstExpressionOptions): ExpressionProvider<C> {
  const maxNodes = options.maxNodes ?? 256;
  if (!Number.isSafeInteger(maxNodes) || maxNodes < 1) throw new RangeError("Invalid expression budget");
  return {
    evaluate(expression, context) {
      if (expression.length > 8192) throw new Error("Expression too long");
      let remaining = maxNodes;
      const visit = (input: unknown, depth = 0): unknown => {
        if (--remaining < 0 || depth > 64) throw new Error("Expression budget exceeded");
        const n = node(input);
        const child = (value: unknown) => visit(value, depth + 1);
        switch (n.type) {
          case "Identifier":
            if (typeof n.name !== "string" || !n.name.startsWith("$")) throw new Error("Unknown identifier");
            return property(context, n.name.slice(1));
          case "NumericLiteral": case "StringLiteral": case "BooleanLiteral": return n.value;
          case "NullLiteral": return null;
          case "OptionalMemberExpression":
          case "MemberExpression":
            return property(child(n.object), n.computed ? child(n.property) : node(n.property).name);
          case "CallExpression": {
            const callee = node(n.callee);
            if (callee.type !== "Identifier" || !Array.isArray(n.arguments)) throw new Error("Unsupported expression call");
            const args = n.arguments.map(child);
            const [value, key] = args;
            switch (callee.name) {
              case "size":
                if (args.length !== 1) throw new Error("size expects one argument");
                if (typeof value === "string" || Array.isArray(value)) return value.length;
                if (value instanceof Map) return Object.getOwnPropertyDescriptor(Map.prototype, "size")!.get!.call(value);
                if (value instanceof Set) return Object.getOwnPropertyDescriptor(Set.prototype, "size")!.get!.call(value);
                if (value && typeof value === "object") return Object.keys(value).length;
                return 0;
              case "get":
                if (args.length !== 2) throw new Error("get expects two arguments");
                return value instanceof Map ? Map.prototype.get.call(value, key) : property(value, key);
              case "has":
                if (args.length !== 2) throw new Error("has expects two arguments");
                if (value instanceof Map) return Map.prototype.has.call(value, key);
                if (value instanceof Set) return Set.prototype.has.call(value, key);
                return property(value, key) !== undefined;
              default: throw new Error("Unsupported expression function");
            }
          }
          case "ArrayExpression":
            if (!Array.isArray(n.elements)) throw new Error("Invalid array");
            return n.elements.map(child);
          case "ConditionalExpression": return child(n.test) ? child(n.consequent) : child(n.alternate);
          case "LogicalExpression": {
            const left = child(n.left);
            switch (n.operator) {
              case "&&": return left && child(n.right);
              case "||": return left || child(n.right);
              case "??": return left ?? child(n.right);
              default: throw new Error("Unsupported logical operator");
            }
          }
          case "UnaryExpression": {
            const value = child(n.argument);
            switch (n.operator) {
              case "!": return !value;
              case "-": return -number(value);
              case "+": return number(value);
              default: throw new Error("Unsupported unary operator");
            }
          }
          case "BinaryExpression": {
            const a = child(n.left), b = child(n.right);
            switch (n.operator) {
              case "==": case "===": return a === b;
              case "!=": case "!==": return a !== b;
              case "+": return typeof a === "string" && typeof b === "string" ? a + b : number(a) + number(b);
              case "-": return number(a) - number(b);
              case "*": return number(a) * number(b);
              case "/": return number(a) / number(b);
              case "%": return number(a) % number(b);
              case "<": return number(a) < number(b);
              case "<=": return number(a) <= number(b);
              case ">": return number(a) > number(b);
              case ">=": return number(a) >= number(b);
              default: throw new Error("Unsupported binary operator");
            }
          }
          default: throw new Error("Unsupported expression node: " + String(n.type));
        }
      };
      return visit(options.parse(expression));
    },
  };
}
