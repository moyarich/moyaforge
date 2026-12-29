/** AST node subset shared by TypeScript-capable parsers such as Babel. */
interface SyntaxNode {
  readonly type: string;
  readonly start?: number;
  readonly end?: number;
  readonly [key: string]: unknown;
}

function nodeOf(value: unknown): SyntaxNode | undefined {
  if (value === null || typeof value !== "object") return undefined;
  const item = value as Record<string, unknown>;
  return typeof item.type === "string"
    ? (item as unknown as SyntaxNode)
    : undefined;
}

function nodesOf(value: unknown): SyntaxNode[] {
  return Array.isArray(value)
    ? value.flatMap((item) => {
        const node = nodeOf(item);
        return node ? [node] : [];
      })
    : [];
}

/** A source directive identifying an emitter and registry entry at an original source location. */
export interface InstrumentationDirective {
  /** Name of the registered emitter to invoke. */
  readonly emitter: string;
  /** Registry entry used to resolve event metadata. */
  readonly registryKey: string;
  /** Zero-based character offset in the original source. */
  readonly offset: number;
  /** 1-based original source coordinates. */
  /** One-based original source line. */
  readonly line: number;
  /** One-based original source column. */
  readonly column: number;
}

/** Configures source instrumentation independently of the execution host. */
export interface InstrumentTypeScriptOptions {
  /** Original TypeScript source to instrument. */
  readonly source: string;
  /** Caller-provided TypeScript-capable parser; e.g. Babel with the typescript plugin. */
  /** Caller-supplied parser returning an AST with source offsets. */
  readonly parse: (source: string) => unknown;
  /** Original source identifier included in emitted locations. */
  readonly fileName?: string;
  /** The execution host supplies this variable at runtime. */
  /** Identifier used to reference the execution runtime in generated code. */
  readonly runtimeIdentifier?: string;
  /** Explicit comments by default; automatic hooks run before supported statements. */
  /** Capture function entry and exit metadata. */
  readonly trackCalls?: boolean;
  /** Explicit uses directives; automatic selects statements; hybrid combines both without duplicate events. */
  readonly mode?: "explicit" | "automatic" | "hybrid";
  /** Optional predicate selecting automatic instrumentation sites. */
  readonly shouldTrace?: (statement: {
    readonly type: string;
    readonly line: number;
    readonly column: number;
  }) => boolean;
}

/** Generated executable source and discovered source directives. */
export interface InstrumentedTypeScript {
  /** Instrumented source to pass to the consumer-owned execution host. */
  readonly code: string;
  /** Directives discovered in the original source. */
  readonly directives: readonly InstrumentationDirective[];
}

/**
 * Uses source AST for lexical placement and variable capture; does not execute
 * source code or depend on TypeScript 7's unavailable classic compiler API.
 * Supports standalone // @emit("trace", $registry.compare) comments.
 */
/** Instrument source without executing it. The caller supplies a parser and controls execution of the generated code. */
export function instrumentTypeScript({
  source,
  parse,
  fileName = "algorithm.ts",
  runtimeIdentifier = "__moyaTrace",
  mode = "explicit",
  trackCalls = false,
  shouldTrace,
}: InstrumentTypeScriptOptions): InstrumentedTypeScript {
  if (!/^[A-Za-z_$][\w$]*$/.test(runtimeIdentifier))
    throw new Error("Invalid runtime identifier");

  const parsed = parse(source);
  const file = nodeOf(parsed);
  if (!file) throw new Error("Parser did not return an AST");
  const program = nodeOf(file.program) ?? file;
  const comments = nodesOf(file.comments);
  if (
    program.type !== "Program" ||
    typeof program.start !== "number" ||
    typeof program.end !== "number"
  ) {
    throw new Error("Expected a TypeScript-compatible Program AST");
  }

  const parents = new WeakMap<object, SyntaxNode>();
  const containers: SyntaxNode[] = [];
  const singleBodies: SyntaxNode[] = [];
  const callSites: SyntaxNode[] = [];
  const visited = new WeakSet<object>();
  const walk = (node: SyntaxNode, parent?: SyntaxNode): void => {
    if (visited.has(node)) return;
    visited.add(node);
    if (parent) {
      parents.set(node, parent);
      if (
        node.type !== "BlockStatement" &&
        ((parent.type === "IfStatement" &&
          (parent.consequent === node || parent.alternate === node)) ||
          ([
            "ForStatement",
            "ForOfStatement",
            "ForInStatement",
            "WhileStatement",
            "DoWhileStatement",
          ].includes(parent.type) &&
            parent.body === node))
      )
        singleBodies.push(node);
    }
    if (node.type === "CallExpression") callSites.push(node);
    if (
      node.type === "Program" ||
      node.type === "BlockStatement" ||
      node.type === "SwitchCase"
    )
      containers.push(node);
    for (const [key, value] of Object.entries(node)) {
      if (
        [
          "loc",
          "comments",
          "tokens",
          "extra",
          "leadingComments",
          "trailingComments",
          "innerComments",
        ].includes(key)
      )
        continue;
      const child = nodeOf(value);
      if (child) walk(child, node);
      else for (const nested of nodesOf(value)) walk(nested, node);
    }
  };
  walk(program);

  const directivePattern =
    /^\s*@emit\(\s*["']([\w-]+)["']\s*,\s*\$registry\.([A-Za-z_$][\w$]*)\s*\)\s*$/;
  const directives: InstrumentationDirective[] = [];
  const insertions: {
    readonly index: number;
    readonly offset: number;
    readonly code: string;
  }[] = [];

  const functionTypes = new Set([
    "FunctionDeclaration",
    "FunctionExpression",
    "ArrowFunctionExpression",
    "ClassMethod",
    "ClassPrivateMethod",
    "ObjectMethod",
  ]);
  const hoisted = new WeakMap<SyntaxNode, SyntaxNode[]>();
  const collectHoisted = (scope: SyntaxNode): SyntaxNode[] => {
    const cached = hoisted.get(scope);
    if (cached) return cached;
    const declarations: SyntaxNode[] = [];
    const scan = (n: SyntaxNode): void => {
      if (
        n !== scope &&
        (functionTypes.has(n.type) ||
          n.type === "StaticBlock" ||
          n.type === "ClassDeclaration" ||
          n.type === "ClassExpression")
      )
        return;
      if (n.type === "VariableDeclaration" && n.kind === "var")
        declarations.push(n);
      for (const [key, value] of Object.entries(n)) {
        if (
          [
            "loc",
            "comments",
            "tokens",
            "extra",
            "leadingComments",
            "trailingComments",
            "innerComments",
          ].includes(key)
        )
          continue;
        const child = nodeOf(value);
        if (child) scan(child);
        else for (const nested of nodesOf(value)) scan(nested);
      }
    };
    scan(scope);
    hoisted.set(scope, declarations);
    return declarations;
  };

  const crossesFunction = (
    owner: SyntaxNode,
    ancestor: SyntaxNode,
  ): boolean => {
    for (
      let current: SyntaxNode | undefined = owner;
      current && current !== ancestor;
      current = parents.get(current)
    ) {
      if (functionTypes.has(current.type)) return true;
    }
    return false;
  };

  const collectPattern = (value: unknown, names: Set<string>): void => {
      const n = nodeOf(value);
      if (!n) return;
      switch (n.type) {
        case "Identifier":
          if (typeof n.name === "string" && n.name !== runtimeIdentifier)
            names.add(n.name);
          break;
        case "AssignmentPattern":
          collectPattern(n.left, names);
          break;
        case "RestElement":
          collectPattern(n.argument, names);
          break;
        case "TSParameterProperty":
          collectPattern(n.parameter, names);
          break;
        case "ObjectPattern":
          for (const property of nodesOf(n.properties))
            collectPattern(property.value ?? property.argument, names);
          break;
        case "ArrayPattern":
          for (const element of nodesOf(n.elements)) collectPattern(element, names);
          break;
      }
    };

  const namesAt = (owner: SyntaxNode, offset: number): string[] => {
    const names = new Set<string>();
    const shadowed = new Set<string>();
    let pending = new Set<string>();
    const addPattern = (value: unknown): void => collectPattern(value, pending);
    const addVariables = (declaration: SyntaxNode) => {
      if (declaration.type !== "VariableDeclaration") return;
      for (const item of nodesOf(declaration.declarations)) addPattern(item.id);
    };

    let resolvedThis = false;
    let sawNonArrowFunction = false;
    for (
      let current: SyntaxNode | undefined = owner;
      current;
      current = parents.get(current)
    ) {
      pending = new Set<string>();
      const unavailable = new Set<string>();
      if (current.type === "BlockStatement" || current.type === "Program") {
        for (const statement of nodesOf(current.body)) {
          if (
            statement.type === "ImportDeclaration" &&
            statement.importKind !== "type"
          ) {
            for (const specifier of nodesOf(statement.specifiers)) {
              if (specifier.importKind !== "type") addPattern(specifier.local);
            }
          }
          const declaration =
            statement.type === "ExportNamedDeclaration"
              ? nodeOf(statement.declaration)
              : statement;
          if (!declaration || declaration.type !== "VariableDeclaration")
            continue;
          if (
            declaration.kind === "var" ||
            (typeof statement.end === "number" && statement.end <= offset) ||
            (current !== owner && crossesFunction(owner, current))
          ) {
            addVariables(declaration);
          } else if (declaration.kind !== "var") {
            const saved = pending;
            pending = unavailable;
            addVariables(declaration);
            pending = saved;
          }
        }
      }
      if (current.type === "SwitchStatement") {
        // All cases share one lexical scope. A declaration in a different
        // case may be uninitialized even if it precedes this source offset.
        // Guarded runtime reads distinguish initialized bindings from TDZ.
        for (const clause of nodesOf(current.cases)) {
          for (const statement of nodesOf(clause.consequent)) {
            addVariables(statement);
          }
        }
      }
      if (current.type === "Program" || functionTypes.has(current.type)) {
        for (const declaration of collectHoisted(current))
          addVariables(declaration);
      }
      if (current.type === "ForStatement") {
        const init = nodeOf(current.init);
        if (init) addVariables(init);
      }
      if (
        current.type === "ForOfStatement" ||
        current.type === "ForInStatement"
      ) {
        const left = nodeOf(current.left);
        if (left) addVariables(left);
      }
      if (current.type === "CatchClause") addPattern(current.param);
      if (
        [
          "FunctionDeclaration",
          "FunctionExpression",
          "ArrowFunctionExpression",
          "ClassMethod",
          "ClassPrivateMethod",
          "ObjectMethod",
        ].includes(current.type)
      ) {
        for (const parameter of nodesOf(current.params)) addPattern(parameter);
        if (
          current.type !== "ArrowFunctionExpression" &&
          !sawNonArrowFunction
        ) {
          resolvedThis =
            current.type === "ClassMethod" ||
            current.type === "ClassPrivateMethod" ||
            current.type === "ObjectMethod";
          sawNonArrowFunction = true;
        }
      }
      for (const name of unavailable) shadowed.add(name);
      for (const name of pending) {
        if (!shadowed.has(name)) names.add(name);
        shadowed.add(name);
      }
    }
    if (resolvedThis) names.add("this");
    return [...names];
  };

  // A closure can run before an outer lexical declaration initializes.
  // Omit unavailable bindings rather than changing the program's behavior.
  let captureName = "__moyaCaptured";
  while (source.includes(captureName) || captureName === runtimeIdentifier)
    captureName += "_";
  const captureVariables = (names: readonly string[]): string =>
    "(() => { const " +
    captureName +
    " = { __proto__: null }; " +
    names
      .map(
        (name) =>
          "try { " +
          captureName +
          "[" +
          JSON.stringify(name) +
          "] = " +
          name +
          "; } catch {}",
      )
      .join(" ") +
    " return " +
    captureName +
    "; })()";

  const parameterNames = (fn: SyntaxNode): string[] => {
    const names = new Set<string>();
    for (const parameter of nodesOf(fn.params)) collectPattern(parameter, names);
    return [...names];
  };
  const asyncContexts = new WeakMap<SyntaxNode, string>();
  if (trackCalls) {
    let sequence = 0;
    for (const body of containers) {
      const fn = parents.get(body);
      if (
        body.type !== "BlockStatement" ||
        !fn ||
        fn.body !== body ||
        !functionTypes.has(fn.type) ||
        !(fn.async || fn.generator)
      )
        continue;
      let local: string;
      do {
        local = "__moyaContext" + sequence++;
      } while (source.includes(local) || local === runtimeIdentifier);
      asyncContexts.set(fn, local);
      const entry = nodesOf(body.directives).at(-1)?.end ?? body.start! + 1;
      const name = nodeOf(fn.id)?.name ?? nodeOf(fn.key)?.name;
      insertions.push({
        index: entry,
        offset: -1,
        code:
          "\nconst " +
          local +
          " = " +
          runtimeIdentifier +
          ".createCallContext(" +
          JSON.stringify(typeof name === "string" ? name : "<anonymous>") +
          ", undefined, " + captureVariables(parameterNames(fn)) +
          ");\n",
      });
    }
  }
  const contextField = (owner: SyntaxNode): string => {
    for (
      let current: SyntaxNode | undefined = owner;
      current;
      current = parents.get(current)
    ) {
      if (functionTypes.has(current.type)) {
        const local = asyncContexts.get(current);
        return local ? "callContext: " + local + ", " : "";
      }
    }
    return "";
  };

  // Wrap direct calls and simple member calls with suspension-free arguments.
  // The arrow retains the original receiver; exclude eval, super and optional calls.
  if (trackCalls)
    for (const call of callSites) {
      const callee = nodeOf(call.callee);
      if (!callee || call.optional) continue;
      const simpleReceiver =
        callee.type === "MemberExpression" &&
        !callee.computed &&
        !callee.optional &&
        ["Identifier", "ThisExpression"].includes(
          nodeOf(callee.object)?.type ?? "",
        ) &&
        nodeOf(callee.property)?.type === "Identifier";
      const direct =
        callee.type === "Identifier" &&
        callee.name !== "eval" &&
        callee.name !== runtimeIdentifier;
      if (!direct && !simpleReceiver) continue;
      if (typeof call.start !== "number" || typeof call.end !== "number")
        continue;
      if (
        !nodesOf(call.arguments).every((argument) =>
          [
            "Identifier",
            "NumericLiteral",
            "StringLiteral",
            "BooleanLiteral",
            "NullLiteral",
            "BigIntLiteral",
          ].includes(argument.type),
        )
      )
        continue;
      let context: string | undefined;
      for (
        let current = parents.get(call);
        current;
        current = parents.get(current)
      ) {
        if (functionTypes.has(current.type)) {
          context = asyncContexts.get(current);
          break;
        }
      }
      if (!context) continue;
      // Parameter initializers execute before the body-local context exists.
      let insideBody = false;
      for (
        let current = parents.get(call);
        current;
        current = parents.get(current)
      ) {
        const parent = parents.get(current);
        if (parent && functionTypes.has(parent.type)) {
          insideBody = parent.body === current;
          break;
        }
      }
      if (!insideBody) continue;
      insertions.push({
        index: call.start,
        offset: Number.MAX_SAFE_INTEGER - 1,
        code: runtimeIdentifier + ".invokeWithContext(" + context + ", () => ",
      });
      insertions.push({ index: call.end, offset: -3, code: ")" });
    }

  const explicitSites = new Set<number>();
  if (mode !== "automatic")
    for (const comment of comments) {
      if (
        comment.type !== "CommentLine" ||
        typeof comment.value !== "string" ||
        typeof comment.start !== "number"
      )
        continue;
      const match = directivePattern.exec(comment.value);
      if (!match) continue;

      const offset = comment.start;
      const lineStart = source.lastIndexOf("\n", offset - 1) + 1;
      if (source.slice(lineStart, offset).trim() !== "") {
        throw new Error(
          "Instrumentation directives must be standalone comments",
        );
      }
      const line = source.slice(0, offset).split("\n").length;
      const column = offset - lineStart + 1;
      const directive: InstrumentationDirective = {
        emitter: match[1],
        registryKey: match[2],
        offset,
        line,
        column,
      };

      const owners = containers.filter((container) => {
        const start = container.start;
        const end = container.end;
        if (container.type === "SwitchCase") {
          const parent = parents.get(container);
          const cases = nodesOf(parent?.cases);
          const next = cases[cases.indexOf(container) + 1];
          const limit = next?.start ?? (parent?.end ?? 0) - 1;
          const testEnd = nodeOf(container.test)?.end ?? start;
          if (typeof testEnd !== "number" || offset <= testEnd || offset >= limit)
            return false;
          // Only comments after the case label colon belong to its statements.
          return /^\s*:/.test(source.slice(testEnd, offset)) ||
            (container.test == null && /^default\s*:/.test(source.slice(testEnd, offset)));
        }
        return (
          typeof start === "number" &&
          typeof end === "number" &&
          offset > start &&
          offset < end
        );
      });
      const owner = owners.sort(
        (a, b) => a.end! - a.start! - (b.end! - b.start!),
      )[0];
      if (!owner) throw new Error("Directive is outside a statement block");

      const statements = nodesOf(
        owner.type === "SwitchCase" ? owner.consequent : owner.body,
      );
      let previousEnd =
        owner.type === "BlockStatement" ? owner.start! + 1 : owner.start!;
      let insertAt: number | undefined;
      for (const statement of statements) {
        if (
          typeof statement.start !== "number" ||
          typeof statement.end !== "number"
        )
          continue;
        if (offset >= previousEnd && offset < statement.start) {
          insertAt = statement.start;
          break;
        }
        if (offset >= statement.start && offset < statement.end) {
          throw new Error(
            "Directive must appear between statements at line " + line,
          );
        }
        previousEnd = statement.end;
      }
      if (insertAt === undefined && offset >= previousEnd) {
        if (owner.type === "SwitchCase") {
          const parent = parents.get(owner);
          const cases = nodesOf(parent?.cases);
          insertAt = cases[cases.indexOf(owner) + 1]?.start ?? parent!.end! - 1;
        } else {
          insertAt =
            owner.type === "BlockStatement" ? owner.end! - 1 : owner.end!;
        }
      }
      if (insertAt === undefined)
        throw new Error("Unable to place directive at line " + line);

      explicitSites.add(insertAt);
      const identifiers = namesAt(owner, offset);
      const variables = captureVariables(identifiers);
      const emitted =
        "\n" +
        runtimeIdentifier +
        ".emit({ " +
        contextField(owner) +
        "emitter: " +
        JSON.stringify(directive.emitter) +
        ", event: " +
        JSON.stringify(directive.registryKey) +
        ", registryKey: " +
        JSON.stringify(directive.registryKey) +
        ", source: { file: " +
        JSON.stringify(fileName) +
        ", line: " +
        line +
        ", column: " +
        column +
        " }, variables: " +
        variables +
        " });\n";
      insertions.push({ index: insertAt, offset, code: emitted });
      directives.push(directive);
    }

  if (mode !== "explicit") {
    const supported = new Set([
      "VariableDeclaration",
      "ExpressionStatement",
      "ReturnStatement",
      "ThrowStatement",
      "IfStatement",
      "ForStatement",
      "ForOfStatement",
      "ForInStatement",
      "WhileStatement",
      "DoWhileStatement",
      "SwitchStatement",
      "TryStatement",
      "BreakStatement",
      "ContinueStatement",
      "DebuggerStatement",
    ]);
    for (const owner of containers) {
      // Avoid module initialization and preserve directive prologues.
      if (owner.type !== "BlockStatement" && owner.type !== "SwitchCase")
        continue;
      for (const statement of nodesOf(
        owner.type === "SwitchCase" ? owner.consequent : owner.body,
      )) {
        const offset = statement.start;
        if (
          typeof offset !== "number" ||
          !supported.has(statement.type) ||
          explicitSites.has(offset)
        )
          continue;
        const line = source.slice(0, offset).split("\n").length;
        const column = offset - source.lastIndexOf("\n", offset - 1);
        if (shouldTrace && !shouldTrace({ type: statement.type, line, column }))
          continue;
        const variables = captureVariables(namesAt(owner, offset));
        const code =
          "\n" +
          runtimeIdentifier +
          ".emit({ " +
          contextField(owner) +
          'event: "statement", source: { file: ' +
          JSON.stringify(fileName) +
          ", line: " +
          line +
          ", column: " +
          column +
          " }, variables: " +
          variables +
          " });\n";
        insertions.push({ index: offset, offset, code });
      }
    }
  }

  if (mode !== "explicit") {
    const safeBodies = new Set([
      "ExpressionStatement",
      "ReturnStatement",
      "ThrowStatement",
      "BreakStatement",
      "ContinueStatement",
      "EmptyStatement",
    ]);
    for (const statement of singleBodies) {
      const offset = statement.start;
      const end = statement.end;
      if (
        typeof offset !== "number" ||
        typeof end !== "number" ||
        !safeBodies.has(statement.type)
      )
        continue;
      const line = source.slice(0, offset).split("\n").length;
      const column = offset - source.lastIndexOf("\n", offset - 1);
      if (shouldTrace && !shouldTrace({ type: statement.type, line, column }))
        continue;
      const variables = captureVariables(namesAt(statement, offset));
      insertions.push({
        index: offset,
        offset,
        code:
          "{\n" +
          runtimeIdentifier +
          ".emit({ " +
          contextField(statement) +
          'event: "statement", source: { file: ' +
          JSON.stringify(fileName) +
          ", line: " +
          line +
          ", column: " +
          column +
          " }, variables: " +
          variables +
          " });\n",
      });
      insertions.push({ index: end, offset: -2, code: "\n}" });
    }
  }

  if (trackCalls) {
    let sequence = 0;
    for (const body of containers) {
      const fn = parents.get(body);
      if (
        body.type !== "BlockStatement" ||
        !fn ||
        fn.body !== body ||
        ![
          "FunctionDeclaration",
          "FunctionExpression",
          "ArrowFunctionExpression",
          "ObjectMethod",
          "ClassMethod",
          "ClassPrivateMethod",
        ].includes(fn.type) ||
        fn.kind === "constructor" ||
        fn.async ||
        fn.generator
      )
        continue;
      const start = body.start! + 1;
      const end = body.end! - 1;
      const prologue = nodesOf(body.directives);
      const entry = prologue.at(-1)?.end ?? start;
      let local: string;
      do {
        local = "__moyaCall" + sequence++;
      } while (source.includes(local) || local === runtimeIdentifier);
      const name = nodeOf(fn.id)?.name ?? nodeOf(fn.key)?.name;
      const label = typeof name === "string" ? name : "<anonymous>";
      insertions.push({
        index: entry,
        offset: -1,
        code:
          "\nconst " +
          local +
          " = " +
          runtimeIdentifier +
          ".enterCall(" +
          JSON.stringify(label) +
          ", " + captureVariables(parameterNames(fn)) +
          ");\ntry {\n",
      });
      insertions.push({
        index: end,
        offset: Number.MAX_SAFE_INTEGER,
        code:
          "\n} finally { " +
          runtimeIdentifier +
          ".exitCall(" +
          local +
          "); }\n",
      });
    }
  }

  let code = source;
  for (const insertion of insertions.sort(
    (a, b) => b.index - a.index || b.offset - a.offset,
  )) {
    code =
      code.slice(0, insertion.index) +
      insertion.code +
      code.slice(insertion.index);
  }
  return { code, directives };
}

export {
  recordSourceExecution,
  type SourceExecutionOptions,
} from "./recordSourceExecution.js";
