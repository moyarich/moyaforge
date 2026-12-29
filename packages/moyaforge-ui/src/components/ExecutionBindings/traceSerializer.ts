import { freezeJson } from "./freezeJson.js";
/**
 * @module traceSerializer
 * JSON-safe, reference-aware snapshots of trusted execution data.
 * Capture preserves graph identity without retaining live object references.
 */
/** JSON-safe scalar, heap reference or tagged special value. References resolve within the containing snapshot. */
export type TraceValue =
  | null
  | string
  | number
  | boolean
  | { readonly $ref: string }
  | {
      readonly $type:
        | "undefined"
        | "nan"
        | "infinity"
        | "-infinity"
        | "-zero"
        | "bigint"
        | "accessor"
        | "truncated"
        | "redacted"
        | "function"
        | "symbol";
      readonly value?: string;
    };

/** Serialized heap node discriminated by `kind`. Nested values may reference other nodes, including the node itself. */
export type TraceNode =
  | { readonly kind: "array"; readonly items: readonly TraceValue[] }
  | {
      readonly kind: "object";
      readonly properties: Readonly<Record<string, TraceValue>>;
    }
  | {
      readonly kind: "map";
      readonly entries: readonly (readonly [TraceValue, TraceValue])[];
    }
  | { readonly kind: "set"; readonly values: readonly TraceValue[] }
  | { readonly kind: "date"; readonly time: number | null };

/** Immutable, self-contained serialized object graph suitable for JSON transport. */
export interface SerializedSnapshot {
  /** Root value or reference into the serialized heap. */
  readonly root: TraceValue;
  /** Object graph nodes indexed by reference ID. */
  readonly heap: Readonly<Record<string, TraceNode>>;
  /**
   * Heap node IDs for collections or objects with entries omitted by `maxEntries`.
   * Omitted when no entries were truncated by that limit.
   * Each ID is unique and references a node in `heap`.
   * Does not describe value-level truncation caused by other capture limits;
   * those values use the `truncated` special-value marker.
   */
  readonly truncatedNodeIds?: readonly string[];
}



/** Capture limits and filtering policies for trusted runtime data. */
export interface TraceCaptureOptions {
  /** Maximum object traversal depth, with the root at depth zero. Defaults to 64. */
  readonly maxDepth?: number;
  /** Maximum entries captured per collection or object. Defaults to 10,000. */
  readonly maxEntries?: number;
  /** Maximum number of object nodes captured in a snapshot. Defaults to 10,000. */
  readonly maxObjects?: number;
  /** Maximum captured string length in UTF-16 code units. Defaults to 100,000. */
  readonly maxStringLength?: number;
  /** Object property names, string Map keys and string array indices whose values are replaced with redaction markers. */
  readonly redactKeys?: readonly string[];
  /** Represent functions and symbols as opaque markers instead of throwing. Defaults to false. */
  readonly opaqueValues?: boolean;
  /** Optional allowlist of top-level recorded variable names, applied by the recorder. */
  readonly includeVariables?: readonly string[];
  /** Top-level recorded variable names to omit, even when included in the allowlist. Applied by the recorder. */
  readonly excludeVariables?: readonly string[];
}

/**
 * Creates a serializer with stable object identities across captures.
 * Each capture produces an immutable, self-contained snapshot detached from live data.
 * Ordinary property getters are not invoked. Only trusted runtime data is supported;
 * proxies and other exotic objects are not a security boundary.
 *
 * @param options - Capture limits, redaction and opaque-value policies.
 * @returns A serializer exposing a synchronous `capture` method.
 * @throws {RangeError} If a numeric capture limit is not a nonnegative safe integer.
 */
export function createTraceSerializer(options: TraceCaptureOptions = {}) {
  const limit = (value: number | undefined, fallback: number) => {
    if (value === undefined) return fallback;
    if (!Number.isSafeInteger(value) || value < 0)
      throw new RangeError("Capture limits must be nonnegative safe integers");
    return value;
  };
  const maxDepth = limit(options.maxDepth, 64);
  const maxEntries = limit(options.maxEntries, 10000);
  const maxObjects = limit(options.maxObjects, 10000);
  const maxStringLength = limit(options.maxStringLength, 100000);
  const redact = new Set(options.redactKeys);

  const identities = new WeakMap<object, string>();
  let nextId = 1;

  /**
   * Captures a runtime value and its reachable object graph.
   * @param input - Trusted runtime value to serialize.
   * @returns Frozen snapshot with stable heap IDs and capture-limit markers.
   * @throws {TypeError} If a function or symbol is encountered without opaque-value support.
   */
  const capture = (input: unknown): SerializedSnapshot => {
    const heap: Record<string, TraceNode> = Object.create(null) as Record<
      string,
      TraceNode
    >;
    const visited = new WeakSet<object>();
    let objectCount = 0;
    const truncatedNodeIds: string[] = [];
    const truncated = (): TraceValue => ({ $type: "truncated" });

    const visit = (value: unknown, depth = 0): TraceValue => {
      if (typeof value === "string" && value.length > maxStringLength)
        return truncated();
      if (
        value === null ||
        typeof value === "string" ||
        typeof value === "boolean"
      )
        return value;
      if (typeof value === "number") {
        if (Number.isNaN(value)) return { $type: "nan" };
        if (value === Infinity) return { $type: "infinity" };
        if (value === -Infinity) return { $type: "-infinity" };
        if (Object.is(value, -0)) return { $type: "-zero" };
        return value;
      }
      if (typeof value === "undefined") return { $type: "undefined" };
      if (typeof value === "bigint")
        return { $type: "bigint", value: String(value) };
      if (options.opaqueValues && typeof value === "function")
        return { $type: "function" };
      if (options.opaqueValues && typeof value === "symbol")
        return { $type: "symbol" };
      if (typeof value !== "object") {
        throw new TypeError("Cannot capture functions or symbols in a trace");
      }
      let id = identities.get(value);
      if (id && visited.has(value)) return { $ref: id };
      if (depth > maxDepth || objectCount >= maxObjects) return truncated();
      objectCount++;
      if (!id) {
        id = "object-" + nextId++;
        identities.set(value, id);
      }
      if (visited.has(value)) return { $ref: id };
      visited.add(value);

      if (Array.isArray(value)) {
        const items: TraceValue[] = [];
        heap[id] = { kind: "array", items };
        if (value.length > maxEntries) truncatedNodeIds.push(id);
        for (let i = 0; i < Math.min(value.length, maxEntries); i++) {
          const descriptor = Object.getOwnPropertyDescriptor(value, String(i));
          items.push(
            redact.has(String(i))
              ? { $type: "redacted" }
              : descriptor
              ? "value" in descriptor
                ? visit(descriptor.value, depth + 1)
                : { $type: "accessor" }
              : { $type: "undefined" },
          );
        }
      } else if (value instanceof Map) {
        const entries: [TraceValue, TraceValue][] = [];
        heap[id] = { kind: "map", entries };
        for (const [key, entryValue] of Map.prototype.entries.call(
          value,
        ) as MapIterator<[unknown, unknown]>) {
          if (entries.length >= maxEntries) {
            truncatedNodeIds.push(id);
            break;
          }
          entries.push([
            visit(key, depth + 1),
            typeof key === "string" && redact.has(key)
              ? { $type: "redacted" }
              : visit(entryValue, depth + 1),
          ]);
        }
      } else if (value instanceof Set) {
        const values: TraceValue[] = [];
        heap[id] = { kind: "set", values };
        for (const item of Set.prototype.values.call(
          value,
        ) as SetIterator<unknown>) {
          if (values.length >= maxEntries) {
            truncatedNodeIds.push(id);
            break;
          }
          values.push(visit(item, depth + 1));
        }
      } else if (value instanceof Date) {
        const time = Date.prototype.getTime.call(value) as number;
        heap[id] = { kind: "date", time: Number.isNaN(time) ? null : time };
      } else {
        const properties: Record<string, TraceValue> = Object.create(
          null,
        ) as Record<string, TraceValue>;
        heap[id] = { kind: "object", properties };
        const keys = Object.keys(value);
        if (keys.length > maxEntries) truncatedNodeIds.push(id);
        for (const key of keys.slice(0, maxEntries)) {
          if (redact.has(key)) {
            properties[key] = { $type: "redacted" };
            continue;
          }
          const descriptor = Object.getOwnPropertyDescriptor(value, key);
          if (descriptor)
            properties[key] =
              "value" in descriptor
                ? visit(descriptor.value, depth + 1)
                : { $type: "accessor" };
        }
      }
      return { $ref: id };
    };

    const root = visit(input);
    return freezeJson({ root, heap, ...(truncatedNodeIds.length ? { truncatedNodeIds } : {}) });
  };
  return { capture };
}

/**
 * Validates a serialized graph before restoration, including node kinds,
 * special-value markers, references and optional collection truncation metadata.
 * @param snapshot - Candidate serialized snapshot.
 * @throws {Error} If the snapshot contains invalid data or unresolved references.
 */
export function validateTraceSnapshot(snapshot: unknown): asserts snapshot is SerializedSnapshot {
  const record = (value: unknown): value is Record<string, unknown> =>
    value !== null && typeof value === "object" && !Array.isArray(value);
  const invalid = (): never => { throw new Error("Invalid trace snapshot"); };
  if (!record(snapshot) || !record(snapshot.heap) || !Object.hasOwn(snapshot, "root"))
    return invalid();
  const heap = snapshot.heap;
  if (Object.hasOwn(snapshot, "truncatedNodeIds")) {
    const ids = snapshot.truncatedNodeIds;
    if (!Array.isArray(ids) || ids.some(id => typeof id !== "string" || !Object.hasOwn(heap, id)) || new Set(ids).size !== ids.length)
      return invalid();
  }
  const tags = new Set([
    "undefined", "nan", "infinity", "-infinity", "-zero", "bigint",
    "accessor", "truncated", "redacted", "function", "symbol",
  ]);
  const value = (item: unknown): void => {
    if (item === null || typeof item === "string" || typeof item === "boolean" ||
      (typeof item === "number" && Number.isFinite(item))) return;
    if (!record(item)) return invalid();
    if (Object.hasOwn(item, "$ref")) {
      if (typeof item.$ref !== "string" || Object.keys(item).length !== 1)
        return invalid();
      if (!Object.hasOwn(heap, item.$ref))
        throw new Error("Unknown trace reference: " + item.$ref);
      return;
    }
    if (typeof item.$type !== "string" || !tags.has(item.$type))
      return invalid();
    if (item.$type === "bigint") {
      if (typeof item.value !== "string" || !/^-?[0-9]+$/.test(item.value) ||
        Object.keys(item).length !== 2) return invalid();
    } else if (Object.keys(item).length !== 1) return invalid();
  };
  const values = (items: unknown): void => {
    if (!Array.isArray(items)) return invalid();
    for (const item of items) value(item);
  };
  value(snapshot.root);
  for (const node of Object.values(heap)) {
    if (!record(node)) return invalid();
    switch (node.kind) {
      case "array": values(node.items); break;
      case "set": values(node.values); break;
      case "object":
        if (!record(node.properties)) return invalid();
        for (const item of Object.values(node.properties)) value(item);
        break;
      case "map":
        if (!Array.isArray(node.entries)) return invalid();
        for (const pair of node.entries) {
          if (!Array.isArray(pair) || pair.length !== 2) return invalid();
          values(pair);
        }
        break;
      case "date":
        if (node.time !== null && (typeof node.time !== "number" ||
          !Number.isFinite(node.time) || Math.abs(node.time) > 8.64e15))
          return invalid();
        break;
      default: return invalid();
    }
  }
}

/**
 * Reconstructs a detached, mutable runtime graph from a validated snapshot.
 * Shared references and cycles retain identity within the restored graph.
 * Redacted, truncated, accessor and opaque-value markers restore as undefined;
 * omitted collection entries are not reconstructed.
 * @param snapshot - Serialized graph to restore.
 * @returns Restored root value.
 * @throws {Error} If snapshot validation fails.
 */
export function restoreTraceSnapshot(snapshot: SerializedSnapshot): unknown {
  validateTraceSnapshot(snapshot);
  const objects: Record<string, unknown> = Object.create(null) as Record<
    string,
    unknown
  >;

  for (const [id, node] of Object.entries(snapshot.heap)) {
    switch (node.kind) {
      case "array":
        objects[id] = new Array(node.items.length);
        break;
      case "object":
        objects[id] = Object.create(null) as object;
        break;
      case "map":
        objects[id] = new Map();
        break;
      case "set":
        objects[id] = new Set();
        break;
      case "date":
        objects[id] = new Date(node.time ?? NaN);
        break;
    }
  }

  const decode = (value: TraceValue): unknown => {
    if (value === null || typeof value !== "object") return value;
    if ("$ref" in value) {
      if (!Object.hasOwn(objects, value.$ref))
        throw new Error("Unknown trace reference: " + value.$ref);
      return objects[value.$ref];
    }
    switch (value.$type) {
      case "undefined":
        return undefined;
      case "nan":
        return NaN;
      case "infinity":
        return Infinity;
      case "-infinity":
        return -Infinity;
      case "-zero":
        return -0;
      case "bigint":
        return BigInt(value.value ?? "");
      case "function":
      case "symbol":
      case "accessor":
      case "truncated":
      case "redacted":
        return undefined;
    }
  };

  for (const [id, node] of Object.entries(snapshot.heap)) {
    switch (node.kind) {
      case "array":
        node.items.forEach((item, index) => {
          (objects[id] as unknown[])[index] = decode(item);
        });
        break;
      case "object":
        for (const [key, value] of Object.entries(node.properties)) {
          Object.defineProperty(objects[id], key, {
            value: decode(value),
            writable: true,
            enumerable: true,
            configurable: true,
          });
        }
        break;
      case "map":
        for (const [key, value] of node.entries)
          (objects[id] as Map<unknown, unknown>).set(
            decode(key),
            decode(value),
          );
        break;
      case "set":
        for (const value of node.values)
          (objects[id] as Set<unknown>).add(decode(value));
        break;
    }
  }
  return decode(snapshot.root);
}
