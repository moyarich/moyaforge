/** A framework-independent external store. Snapshots should retain identity until state changes. */
export interface ReadableStore<T> {
  getSnapshot(): T;
  subscribe(listener: () => void): () => void;
}

/** Evaluates developer-authored expressions against a supplied context. Implementations must define their own supported syntax and safety limits. */
export interface ExpressionProvider<C> {
  /** Evaluate an expression using the supplied namespaces; unsupported syntax may throw. */
  evaluate(expression: string, context: C): unknown;
  /** Optional validation of expression syntax without evaluation. */
  /** Optionally validate expression syntax without evaluating it. */
  validate?(expression: string): void;
}

/** Namespaces available to live and playback expressions. Captured variables and frame metadata are independent of the visualizer. */
export type BindingContext = {
  /** Captured lexical variables, accessible through `$variables`. */
  variables: Readonly<Record<string, unknown>>;
  /** Original source location, accessible through `$source`. */
  source?: unknown;
  /** Algorithm input, accessible through `$input`. */
  input?: unknown;
  /** Current event or decoded playback frame, accessible through `$frame`. */
  frame?: unknown;
  /** Preceding recorded frame, accessible through `$previous`. */
  previous?: unknown;
  /** Declarative metadata entries, accessible through `$registry`. */
  registry?: Readonly<Record<string, unknown>>;
  /** Consumer-supplied metadata, accessible through `$context`. */
  context?: unknown;
  /** Resolve a registry entry using the current evaluation dependency scope. */
  /** Resolve a registry entry through the shared dependency resolver. */
  resolveRegistry?: (key: string) => unknown;
};

/** Declarative props tree. A standalone object containing an expr string represents an expression; other objects are metadata. */
export type BindingDefinition = Readonly<Record<string, unknown>>;

/** Discriminated result of evaluating, projecting and validating visualizer props. */
export type BindingResult<T> =
  | { readonly status: "ready"; readonly props: T }
  | { readonly status: "error"; readonly error: unknown };

/** Configuration for a reactive binding adapter. No UI framework is required. */
export interface ExpressionBindingsOptions<C, T> {
  /** Store supplying the current evaluation context. */
  source: ReadableStore<C>;
  /** Declarative props or a trusted developer-authored projection. */
  bindings: BindingDefinition | ((context: C) => T);
  /** Provider responsible for interpreting expression syntax. */
  expressionProvider?: ExpressionProvider<C>;
  /** Optional developer projection of resolved declarative data and captured context. */
  /** Optional projection from resolved metadata into consumer props. */
  transform?: (value: unknown, context: C) => T;
  /** Validate or normalize projected props before publishing a snapshot. */
  validate?: (value: unknown) => T;
  /** Subscribe to the source only while consumers are subscribed. */
  lazy?: boolean;
}

/** Recursively resolves expression wrappers without executing arbitrary JavaScript. Throws for circular definitions or unsupported expressions. */
export function resolveBindingDefinition<C>(
  value: unknown,
  context: C,
  provider?: ExpressionProvider<C>,
): unknown {
  const active = new WeakSet<object>();
  let evaluationContext = context;
  if (provider && context && typeof context === "object" &&
      "registry" in context && !("resolveRegistry" in context)) {
    // Copy descriptors rather than spreading user-owned context: object spread
    // executes getters before our safe property readers can reject them.
    const scoped = Object.defineProperties(
      Object.create(Object.getPrototypeOf(context)) as C & BindingContext,
      Object.getOwnPropertyDescriptors(context),
    );
    const resolver = createRegistryResolver(scoped, provider as ExpressionProvider<BindingContext>);
    Object.defineProperty(scoped, "resolveRegistry", {
      value: resolver.resolve,
      enumerable: true,
      configurable: true,
    });
    evaluationContext = scoped;
  }
  const visit = (item: unknown, depth: number): unknown => {
    if (depth > 128) throw new Error("Binding definition depth exceeded");
    if (item === null || typeof item !== "object") return item;
    if (active.has(item)) throw new Error("Circular binding definition");
    active.add(item);
    try {
      const entries = Object.keys(item).map((key) => {
        const descriptor = Object.getOwnPropertyDescriptor(item, key);
        if (!descriptor || !("value" in descriptor))
          throw new Error("Binding accessors are not supported");
        return [key, descriptor.value] as const;
      });
      if (Array.isArray(item)) {
        const result = new Array(item.length);
        for (const [key, child] of entries) {
          if (!/^(0|[1-9]\d*)$/.test(key) || Number(key) >= item.length)
            throw new Error("Invalid binding array property");
          result[Number(key)] = visit(child, depth + 1);
        }
        return result;
      }
      if (entries.length === 1 && entries[0][0] === "expr") {
        if (typeof entries[0][1] !== "string")
          throw new Error("Invalid binding expression");
        if (!provider) throw new Error("An expression provider is required");
        return provider.evaluate(entries[0][1], evaluationContext);
      }
      return Object.fromEntries(
        entries.map(([key, child]) => [key, visit(child, depth + 1)]),
      );
    } finally {
      active.delete(item);
    }
  };
  return visit(value, 0);
}

/** Safe default for simple own-property paths. Complex expressions require an explicit provider. */
/** Create an expression provider supporting namespace property paths rather than arbitrary JavaScript. */
export function createPathExpressionProvider<
  C extends object,
>(): ExpressionProvider<C> {
  const active = new Set<string>();
  let remaining = 4096;
  const provider: ExpressionProvider<C> = {
    evaluate(expression, context) {
      if (!/^\$[A-Za-z_]\w*(?:\.[A-Za-z_]\w*|\[\d+\])*$/.test(expression)) {
        throw new Error("Unsupported path expression: " + expression);
      }
      const keys = expression
        .slice(1)
        .replace(/\[(\d+)\]/g, ".$1")
        .split(".");
      let value: unknown = context;
      const bindingContext = context as BindingContext;
      const resolverDescriptor = Object.getOwnPropertyDescriptor(bindingContext, "resolveRegistry");
      if (resolverDescriptor && !("value" in resolverDescriptor))
        throw new Error("Accessor properties are not supported");
      const resolver = (resolverDescriptor?.value as BindingContext["resolveRegistry"] | undefined) ??
        createRegistryResolver(bindingContext, provider as ExpressionProvider<BindingContext>).resolve;
      if (active.has(expression)) throw new Error("Circular registry expression: " + expression);
      if (active.size >= 128) throw new Error("Registry expression depth exceeded");
      if (active.size === 0) remaining = 4096;
      active.add(expression);
      try {
      for (const [index, key] of keys.entries()) {
        if (--remaining < 0) throw new Error("Expression budget exceeded");
        if (["__proto__", "prototype", "constructor"].includes(key))
          throw new Error("Unsafe path");
        if (value === null || typeof value !== "object") return undefined;
        const descriptor = Object.getOwnPropertyDescriptor(value, key);
        if (!descriptor) return undefined;
        if (!("value" in descriptor))
          throw new Error("Accessor properties are not supported");
        value = descriptor.value;
        if (keys[0] === "registry" && index > 0) {
          if (index === 1 && value !== undefined) value = resolver(key);
        }
      }
      return value;
      } finally {
        active.delete(expression);
      }
    },
  };
  return provider;
}

/** Detach and freeze plain data without freezing consumer-owned objects. */
function immutableBindingProps<T>(value: T): T {
  const seen = new WeakMap<object, object>();
  const copy = (item: unknown): unknown => {
    if (item === null || typeof item !== "object") return item;
    const existing = seen.get(item);
    if (existing) return existing;
    if (item instanceof Map || item instanceof Set || item instanceof Date) {
      const target = item instanceof Map ? new Map() :
        item instanceof Set ? new Set() : new Date(item.getTime());
      const deny = () => { throw new TypeError("Immutable binding collection"); };
      const proxy = new Proxy(target, {
        get(object, key) {
          if (key === "valueOf" && !(object instanceof Date)) return () => proxy;
          if (typeof key === "string" && (
            (object instanceof Map && ["set", "delete", "clear"].includes(key)) ||
            (object instanceof Set && ["add", "delete", "clear"].includes(key)) ||
            (object instanceof Date && key.startsWith("set"))
          )) return deny;
          if (key === "forEach" && object instanceof Map)
            return (callback: (...args: unknown[]) => void, thisArg?: unknown) =>
              object.forEach((value, mapKey) => callback.call(thisArg, value, mapKey, proxy));
          if (key === "forEach" && object instanceof Set)
            return (callback: (...args: unknown[]) => void, thisArg?: unknown) =>
              object.forEach((value) => callback.call(thisArg, value, value, proxy));
          const value = Reflect.get(object, key, object);
          return typeof value === "function" ? value.bind(object) : value;
        },
        set: deny,
        defineProperty: deny,
        deleteProperty: deny,
        setPrototypeOf: deny,
      });
      seen.set(item, proxy);
      if (item instanceof Map && target instanceof Map)
        for (const [key, value] of item) target.set(copy(key), copy(value));
      if (item instanceof Set && target instanceof Set)
        for (const value of item) target.add(copy(value));
      Object.freeze(target);
      return proxy;
    }
    const prototype = Object.getPrototypeOf(item);
    if (!Array.isArray(item) && prototype !== Object.prototype && prototype !== null)
      return item;
    const result = Array.isArray(item) ? new Array(item.length) : Object.create(prototype);
    seen.set(item, result);
    for (const key of Reflect.ownKeys(item)) {
      if (Array.isArray(item) && key === "length") continue;
      const descriptor = Object.getOwnPropertyDescriptor(item, key)!;
      if (!("value" in descriptor)) throw new Error("Binding props accessors are not supported");
      Object.defineProperty(result, key, { ...descriptor, value: copy(descriptor.value) });
    }
    return Object.freeze(result);
  };
  return copy(value) as T;
}

/** Framework-independent adapter. Source snapshots must be immutable. */
/** Create a reactive, framework-independent binding store with cached projected props. */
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
      const projected = options.transform ? options.transform(value, context) : value;
      return Object.freeze({
        status: "ready" as const,
        props: immutableBindingProps(options.validate ? options.validate(projected) : (projected as T)),
      });
    } catch (error) {
      return Object.freeze({ status: "error" as const, error });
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
      try {
        if (!unsubscribe) unsubscribe = options.source.subscribe(refresh);
        if (sourceSnapshot !== options.source.getSnapshot()) refresh();
      } catch (error) {
        listeners.delete(listener);
        if (options.lazy && listeners.size === 0) {
          unsubscribe?.();
          unsubscribe = undefined;
        }
        throw error;
      }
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

/** Connect an imperative renderer to selected binding snapshots. */
/** Connect binding snapshots to imperative consumers. Returns an idempotent disconnect callback. */
export function connectImperativeBindings<T>(
  source: ReadableStore<BindingResult<T>>,
  handlers: {
    readonly update: (props: T) => void;
    readonly onError?: (error: unknown) => void;
  },
): () => void {
  let disposed = false;
  let previous: BindingResult<T> | undefined;
  const sync = () => {
    if (disposed) return;
    const snapshot = source.getSnapshot();
    if (snapshot === previous) return;
    previous = snapshot;
    if (snapshot.status === "ready") handlers.update(snapshot.props);
    else handlers.onError?.(snapshot.error);
  };
  let initializing = true;
  const unsubscribe = source.subscribe(() => { if (!initializing) sync(); });
  initializing = false;
  try {
    sync();
  } catch (error) {
    disposed = true;
    unsubscribe();
    throw error;
  }
  return () => {
    if (disposed) return;
    disposed = true;
    unsubscribe();
  };
}

/** Provider-neutral registry lookup for custom expression implementations.
 * Resolve only requested entries, sharing a dependency budget and cycle guard.
 */
/** Create a scoped registry dependency resolver with caching, cycle detection and a dependency budget. */
export function createRegistryResolver(
  context: BindingContext,
  provider: ExpressionProvider<BindingContext>,
  maxDependencies = 256,
) {
  if (!Number.isSafeInteger(maxDependencies) || maxDependencies < 1)
    throw new RangeError("Invalid registry dependency budget");
  const active = new Set<string>();
  const cache = new Map<string, unknown>();
  let remaining = maxDependencies;
  const scoped = Object.defineProperties(
    Object.create(Object.getPrototypeOf(context)) as BindingContext,
    Object.getOwnPropertyDescriptors(context),
  );
  Object.defineProperty(scoped, "resolveRegistry", {
    value: (key: string): unknown => resolve(key),
    enumerable: true,
    configurable: true,
  });
  const resolve = (key: string): unknown => {
    if (active.has(key)) throw new Error("Circular registry dependency: " + key);
    if (cache.has(key)) return cache.get(key);
    if (--remaining < 0 || active.size >= 64)
      throw new Error("Registry dependency budget exceeded");
    const registryDescriptor = Object.getOwnPropertyDescriptor(context, "registry");
    if (registryDescriptor && !("value" in registryDescriptor))
      throw new Error("Accessor properties are not supported");
    const registry = registryDescriptor?.value as BindingContext["registry"];
    const entry = registry && Object.getOwnPropertyDescriptor(registry, key);
    if (!entry || !("value" in entry)) throw new Error("Unknown registry entry: " + key);
    active.add(key);
    try {
      const result = resolveBindingDefinition(entry.value, scoped, provider);
      cache.set(key, result);
      return result;
    } finally {
      active.delete(key);
    }
  };
  return { resolve };
}
