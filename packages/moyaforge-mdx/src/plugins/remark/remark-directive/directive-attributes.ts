/** Declarative attribute values, never evaluated as JavaScript. */
export type DirectiveValue =
  | string
  | number
  | boolean
  | null
  | DirectiveValue[]
  | { [key: string]: DirectiveValue };
export type DirectiveProps = Record<string, DirectiveValue>;

const forbidden = new Set([
  "__proto__",
  "constructor",
  "prototype",
  "dangerouslySetInnerHTML",
  "children",
  "ref",
]);

/** Normalize class to className and reject reserved, structural or executable prop names. */
function safeName(name: string): string {
  const prop = name === "class" ? "className" : name;
  if (forbidden.has(prop) || /^on[A-Z]/.test(prop))
    throw new Error(
      "Unsupported directive prop: " +
        prop +
        ". Use trusted MDX JSX for executable or structural props.",
    );
  return prop;
}

/** Convert authored attribute text to a JSON value, preserving quoted strings unless explicitly prefixed with json:. */
function literal(value: string, quoted: boolean): DirectiveValue {
  if (value.startsWith("json:")) {
    const parsed = JSON.parse(value.slice(5)) as DirectiveValue;
    return parsed;
  }
  if (quoted) return value;
  if (value === "true") return true;
  if (value === "false") return false;
  if (value === "null") return null;
  if (
    /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/.test(value) &&
    Number.isFinite(Number(value))
  )
    return Number(value);
  return value;
}

/**
 * Parse declarative directive attributes without evaluating executable expressions.
 * @param source - Authored text inside the attribute braces.
 * @returns Typed props and names of bare flags, in authored order.
 * @throws If attributes are malformed, duplicated or use forbidden prop names.
 */
export function readDirectiveAttributes(source: string) {
  const props: DirectiveProps = Object.create(null);
  const flags: string[] = [];
  let index = 0;
  /** Advance the attribute scanner past whitespace. */
  const space = () => {
    while (/\s/.test(source[index] ?? "") && index < source.length) index++;
  };
  /** Store a validated prop under its normalized name, rejecting duplicate keys. */
  const put = (name: string, value: DirectiveValue) => {
    const key = safeName(name);
    if (Object.hasOwn(props, key))
      throw new Error("Duplicate directive prop: " + key);
    props[key] = value;
  };
  while (index < source.length) {
    space();
    if (index === source.length) break;
    const shorthand = /^[.#]([\w-]+)/.exec(source.slice(index));
    if (shorthand) {
      index += shorthand[0].length;
      if (shorthand[0][0] === ".") {
        props.className = [props.className, shorthand[1]]
          .filter(Boolean)
          .join(" ");
      } else put("id", shorthand[1]);
      continue;
    }
    const name = /^[A-Za-z_$][\w$-]*/.exec(source.slice(index))?.[0];
    if (!name)
      throw new Error(
        "Invalid directive attribute near: " + source.slice(index),
      );
    index += name.length;
    space();
    if (source[index] !== "=") {
      put(name, true);
      flags.push(name);
      continue;
    }
    index++;
    space();
    const quote = source[index];
    if (quote === '"' || quote === "'") {
      index++;
      const start = index;
      while (index < source.length && source[index] !== quote) index++;
      if (index === source.length)
        throw new Error("Unclosed directive attribute: " + name);
      put(name, literal(source.slice(start, index), true));
      index++;
    } else {
      const value = /^[^\s]+/.exec(source.slice(index))?.[0] ?? "";
      index += value.length;
      put(name, literal(value, false));
    }
  }
  return { props, flags };
}

/** Serialize values into literal ESTree, not executable source expressions. */
function expression(value: DirectiveValue): object {
  if (Array.isArray(value))
    return { type: "ArrayExpression", elements: value.map(expression) };
  if (value !== null && typeof value === "object")
    return {
      type: "ObjectExpression",
      properties: Object.entries(value).map(
        /** Serialize each object entry as a computed literal ESTree property. */ ([
          key,
          child,
        ]) => ({
          type: "Property",
          kind: "init",
          method: false,
          shorthand: false,
          computed: true,
          key: { type: "Literal", value: key },
          value: expression(child),
        }),
      ),
    };
  if (typeof value === "number" && value < 0)
    return {
      type: "UnaryExpression",
      operator: "-",
      prefix: true,
      argument: { type: "Literal", value: -value },
    };
  return { type: "Literal", value };
}

/**
 * Convert a declarative prop to an MDX JSX attribute without evaluating code.
 * @param name - Validated component prop name.
 * @param value - Declarative JSON-compatible value.
 * @returns JSX attribute node using literal ESTree for non-string values.
 */
export function directivePropAttribute(name: string, value: DirectiveValue) {
  return {
    type: "mdxJsxAttribute" as const,
    name,
    value:
      typeof value === "string"
        ? value
        : value === true
          ? null
          : {
              type: "mdxJsxAttributeValueExpression" as const,
              value: JSON.stringify(value),
              data: {
                estree: {
                  type: "Program" as const,
                  sourceType: "module" as const,
                  body: [
                    {
                      type: "ExpressionStatement" as const,
                      expression: expression(value),
                    },
                  ],
                },
              },
            },
  };
}

/**
 * Extract the final attribute group from a directive opening line.
 * @param line - Original authored opening line.
 * @returns Text inside the attribute braces, or undefined if absent.
 */
export function authoredAttributeText(line: string): string | undefined {
  // The opening line's final brace group is attributes, not the label.
  return /^(?: {0,3}):{2,}\s*[\w-]+(?:\[[^\]]*\]|[^{}]*?)?\s*\{(.*)\}\s*$/.exec(
    line,
  )?.[1];
}

/**
 * Match a preview-code container opening consistently across parser stages.
 * @param line - Authored source line.
 * @returns Opening fence width, or undefined for other lines.
 */
export function previewOpening(line: string) {
  const match = /^ {0,3}(:{3,})\s*preview-code(?=\[|\{|\s|$)/.exec(line);
  if (!match) return;
  return { width: match[1].length };
}
