export interface ReadableStore<T> {
  getSnapshot(): T;
  subscribe(listener: () => void): () => void;
}

export interface ExpressionProvider<C> {
  evaluate(expression: string, context: C): unknown;
}

export type BindingContext = {
  variables: Readonly<Record<string, unknown>>;
  frame?: unknown;
  previous?: unknown;
  registry?: Readonly<Record<string, unknown>>;
  context?: unknown;
};

export type BindingDefinition = Readonly<Record<string, unknown>>;

export type BindingResult<T> =
  | { readonly status: "ready"; readonly props: T }
  | { readonly status: "error"; readonly error: unknown };

export interface ExpressionBindingsOptions<C, T> {
  source: ReadableStore<C>;
  bindings: BindingDefinition | ((context: C) => T);
  expressionProvider?: ExpressionProvider<C>;
  validate?: (value: unknown) => T;
  lazy?: boolean;
}

export function resolveBindingDefinition<C>(
  value: unknown,
  context: C,
  provider?: ExpressionProvider<C>,
): unknown {
  if (Array.isArray(value))
    return value.map((item) =>
      resolveBindingDefinition(item, context, provider),
    );
  if (value !== null && typeof value === "object") {
    const entries = Object.entries(value);
    if (
      entries.length === 1 &&
      entries[0][0] === "expr" &&
      typeof entries[0][1] === "string"
    ) {
      if (!provider) throw new Error("An expression provider is required");
      return provider.evaluate(entries[0][1], context);
    }
    return Object.fromEntries(
      entries.map(([key, item]) => [
        key,
        resolveBindingDefinition(item, context, provider),
      ]),
    );
  }
  return value;
}

/** Safe default for simple own-property paths. Complex expressions require an explicit provider. */
export function createPathExpressionProvider<
  C extends object,
>(): ExpressionProvider<C> {
  return {
    evaluate(expression, context) {
      if (!/^\$[A-Za-z_]\w*(?:\.[A-Za-z_]\w*|\[\d+\])*$/.test(expression)) {
        throw new Error("Unsupported path expression: " + expression);
      }
      const keys = expression
        .slice(1)
        .replace(/\[(\d+)\]/g, ".$1")
        .split(".");
      let value: unknown = context;
      for (const key of keys) {
        if (["__proto__", "prototype", "constructor"].includes(key))
          throw new Error("Unsafe path");
        if (value === null || typeof value !== "object") return undefined;
        const descriptor = Object.getOwnPropertyDescriptor(value, key);
        if (!descriptor) return undefined;
        if (!("value" in descriptor))
          throw new Error("Accessor properties are not supported");
        value = descriptor.value;
      }
      return value;
    },
  };
}

/** Framework-independent adapter. Source snapshots must be immutable. */
export function createExpressionBindings<C, T>(
  options: ExpressionBindingsOptions<C, T>,
) {
  const listeners = new Set<() => void>();
  let disposed = false;
  const compute = (): BindingResult<T> => {
    try {
      const context = options.source.getSnapshot();
      const value =
        typeof options.bindings === "function"
          ? options.bindings(context)
          : resolveBindingDefinition(
              options.bindings,
              context,
              options.expressionProvider,
            );
      return {
        status: "ready",
        props: options.validate ? options.validate(value) : (value as T),
      };
    } catch (error) {
      return { status: "error", error };
    }
  };
  let snapshot = compute();
  let sourceSnapshot = options.source.getSnapshot();
  const refresh = () => {
    if (disposed) return;
    sourceSnapshot = options.source.getSnapshot();
    snapshot = compute();
    for (const listener of [...listeners]) listener();
  };
  let unsubscribe = options.lazy
    ? undefined
    : options.source.subscribe(refresh);
  return {
    getSnapshot: () => {
      if (
        options.lazy &&
        !disposed &&
        sourceSnapshot !== options.source.getSnapshot()
      )
        refresh();
      return snapshot;
    },
    subscribe(listener: () => void) {
      if (disposed) throw new Error("Bindings have been disposed");
      listeners.add(listener);
      if (!unsubscribe) unsubscribe = options.source.subscribe(refresh);
      if (sourceSnapshot !== options.source.getSnapshot()) refresh();
      return () => {
        listeners.delete(listener);
        if (options.lazy && listeners.size === 0) {
          unsubscribe?.();
          unsubscribe = undefined;
        }
      };
    },
    refresh,
    dispose() {
      if (disposed) return;
      disposed = true;
      unsubscribe?.();
      listeners.clear();
    },
  };
}
