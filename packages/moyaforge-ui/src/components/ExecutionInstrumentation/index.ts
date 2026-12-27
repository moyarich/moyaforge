import type * as TS from "typescript";

/** Comment directives are deliberately limited to literal emitter and registry names. */
export interface InstrumentationDirective {
  readonly emitter: string;
  readonly registryKey: string;
  readonly offset: number;
  /** Coordinates refer to the original source (1-based). */
  readonly line: number;
  readonly column: number;
}

export interface InstrumentTypeScriptOptions {
  readonly source: string;
  readonly compiler: typeof TS;
  readonly fileName?: string;
  /** Must be provided by the execution host at runtime. */
  readonly runtimeIdentifier?: string;
}

export interface InstrumentedTypeScript {
  readonly code: string;
  readonly directives: readonly InstrumentationDirective[];
}

/**
 * Injects runtime emit calls at standalone // @emit("trace", $registry.compare)
 * comments. The compiler is supplied by the caller, not bundled into the UI.
 * This is source-to-source transformation only: it never executes user code.
 */
export function instrumentTypeScript({
  source,
  compiler: ts,
  fileName = "algorithm.ts",
  runtimeIdentifier = "__moyaTrace",
}: InstrumentTypeScriptOptions): InstrumentedTypeScript {
  if (!/^[A-Za-z_$][\w$]*$/.test(runtimeIdentifier)) throw new Error("Invalid runtime identifier");
  const parsed = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  const scanner = ts.createScanner(ts.ScriptTarget.Latest, false, ts.LanguageVariant.Standard, source);
  const directives: InstrumentationDirective[] = [];
  const directivePattern = /^\/\/\s*@emit\(\s*["']([\w-]+)["']\s*,\s*\$registry\.([A-Za-z_$][\w$]*)\s*\)\s*$/;

  let token = scanner.scan();
  while (token !== ts.SyntaxKind.EndOfFileToken) {
    if (token === ts.SyntaxKind.SingleLineCommentTrivia) {
      const match = directivePattern.exec(scanner.getTokenText());
      if (match) {
        const offset = scanner.getTokenPos();
        const position = parsed.getLineAndCharacterOfPosition(offset);
        directives.push({
          emitter: match[1],
          registryKey: match[2],
          offset,
          line: position.line + 1,
          column: position.character + 1,
        });
      }
    }
    token = scanner.scan();
  }

  const namesAt = (node: TS.Node, offset: number): string[] => {
    const names = new Set<string>();
    const addBindingName = (name: TS.BindingName): void => {
      if (ts.isIdentifier(name)) {
        if (name.text !== runtimeIdentifier) names.add(name.text);
      } else {
        for (const element of name.elements) {
          if (ts.isBindingElement(element)) addBindingName(element.name);
        }
      }
    };
    const addDeclarations = (list: TS.VariableDeclarationList) => {
      for (const declaration of list.declarations) addBindingName(declaration.name);
    };
    let includeThis = false;

    for (let current: TS.Node | undefined = node; current; current = current.parent) {
      if (ts.isBlock(current) || ts.isSourceFile(current)) {
        for (const statement of current.statements) {
          if (statement.getEnd() <= offset && ts.isVariableStatement(statement)) {
            addDeclarations(statement.declarationList);
          }
        }
      }
      if (ts.isForStatement(current) && current.initializer && ts.isVariableDeclarationList(current.initializer)) {
        addDeclarations(current.initializer);
      }
      if ((ts.isForOfStatement(current) || ts.isForInStatement(current))
          && ts.isVariableDeclarationList(current.initializer)) {
        addDeclarations(current.initializer);
      }
      if (ts.isCatchClause(current) && current.variableDeclaration) {
        addBindingName(current.variableDeclaration.name);
      }
      if (ts.isFunctionDeclaration(current) || ts.isFunctionExpression(current)
          || ts.isArrowFunction(current) || ts.isMethodDeclaration(current)
          || ts.isConstructorDeclaration(current) || ts.isGetAccessorDeclaration(current)
          || ts.isSetAccessorDeclaration(current)) {
        for (const parameter of current.parameters) addBindingName(parameter.name);
        if (ts.isMethodDeclaration(current) || ts.isConstructorDeclaration(current)
            || ts.isGetAccessorDeclaration(current) || ts.isSetAccessorDeclaration(current)) {
          includeThis = true;
        }
      }
    }
    // Capturing 'this' makes instance-based algorithms (including circular
    // linked lists) available to registry expressions without a custom hook.
    if (includeThis) names.add("this");
    return [...names];
  };

  const factory = ts.factory;
  const makeEmit = (directive: InstrumentationDirective, owner: TS.Node): TS.Statement => {
    const properties = namesAt(owner, directive.offset).map(name =>
      name === "this"
        ? factory.createPropertyAssignment("this", factory.createThis())
        : factory.createShorthandPropertyAssignment(name),
    );
    return factory.createExpressionStatement(factory.createCallExpression(
      factory.createPropertyAccessExpression(factory.createIdentifier(runtimeIdentifier), "emit"),
      undefined,
      [factory.createObjectLiteralExpression([
        factory.createPropertyAssignment("emitter", factory.createStringLiteral(directive.emitter)),
        factory.createPropertyAssignment("event", factory.createStringLiteral(directive.registryKey)),
        factory.createPropertyAssignment("registryKey", factory.createStringLiteral(directive.registryKey)),
        factory.createPropertyAssignment("source", factory.createObjectLiteralExpression([
          factory.createPropertyAssignment("file", factory.createStringLiteral(fileName)),
          factory.createPropertyAssignment("line", factory.createNumericLiteral(directive.line)),
          factory.createPropertyAssignment("column", factory.createNumericLiteral(directive.column)),
        ])),
        factory.createPropertyAssignment("variables", factory.createObjectLiteralExpression(properties)),
      ])],
    ));
  };

  // Use the innermost statement container so trailing directives before a
  // closing brace execute after the last statement rather than being lost.
  const containers: (TS.Block | TS.SourceFile)[] = [];
  const collect = (node: TS.Node): void => {
    if (ts.isBlock(node) || ts.isSourceFile(node)) containers.push(node);
    ts.forEachChild(node, collect);
  };
  collect(parsed);
  const byContainer = new Map<TS.Node, InstrumentationDirective[]>();
  for (const directive of directives) {
    const owners = containers.filter(container => {
      const start = ts.isSourceFile(container) ? 0 : container.getStart(parsed) + 1;
      const end = ts.isSourceFile(container) ? source.length : container.getEnd() - 1;
      return directive.offset >= start && directive.offset < end;
    });
    const owner = owners.sort((a, b) => (a.getEnd() - a.getStart()) - (b.getEnd() - b.getStart()))[0];
    if (!owner) throw new Error("Directive is outside a statement block at line " + directive.line);
    const assigned = byContainer.get(owner) ?? [];
    assigned.push(directive);
    byContainer.set(owner, assigned);
  }

  const transform: TS.TransformerFactory<TS.SourceFile> = context => {
    const visit: TS.Visitor = node => {
      if (ts.isBlock(node) || ts.isSourceFile(node)) {
        const statements: TS.Statement[] = [];
        const assigned = byContainer.get(node) ?? [];
        let position = 0;
        let previousEnd = ts.isBlock(node) ? node.getStart(parsed) + 1 : 0;
        for (const statement of node.statements) {
          const before = statement.getStart(parsed);
          while (position < assigned.length && assigned[position].offset < before) {
            const directive = assigned[position++];
            if (directive.offset >= previousEnd) statements.push(makeEmit(directive, node));
          }
          statements.push(ts.visitNode(statement, visit) as TS.Statement);
          previousEnd = statement.getEnd();
        }
        while (position < assigned.length) {
          const directive = assigned[position++];
          if (directive.offset >= previousEnd) statements.push(makeEmit(directive, node));
        }
        return ts.isBlock(node)
          ? factory.updateBlock(node, statements)
          : factory.updateSourceFile(node, statements);
      }
      return ts.visitEachChild(node, visit, context);
    };
    return root => ts.visitNode(root, visit) as TS.SourceFile;
  };
  const transformed = ts.transform(parsed, [transform]);
  try {
    return {
      code: ts.createPrinter({ newLine: ts.NewLineKind.LineFeed }).printFile(transformed.transformed[0]),
      directives,
    };
  } finally {
    transformed.dispose();
  }
}
