import {
  createTraceSerializer,
  restoreTraceSnapshot,
  type SerializedSnapshot,
  type TraceCaptureOptions,
} from "./traceSerializer.js";
import {
  createExpressionBindings,
  resolveBindingDefinition,
  createPathExpressionProvider,
  type BindingContext,
  type BindingDefinition,
  type ExpressionProvider,
  type ReadableStore,
} from "./bindings.js";

export interface SourceLocation {
  readonly file: string;
  readonly line: number;
  readonly column: number;
}

export interface ExecutionCall {
  readonly id: number;
  readonly name: string;
  readonly parentId?: number;
  readonly arguments?: SerializedSnapshot;
}

export interface ExecutionCallContext {
  readonly stack: readonly ExecutionCall[];
}

export interface TraceFrame {
  readonly id: number;
  readonly event: string;
  readonly registryKey?: string;
  readonly stack?: readonly ExecutionCall[];
  readonly source?: SourceLocation;
  readonly variables: SerializedSnapshot;
  readonly payload?: SerializedSnapshot;
}

export interface ExecutionRecording {
  readonly version: 1;
  readonly input?: SerializedSnapshot;
  readonly frames: readonly TraceFrame[];
}

export interface EmitEvent {
  readonly event: string;
  readonly variables: Readonly<Record<string, unknown>>;
  readonly payload?: unknown;
  readonly registryKey?: string;
  readonly stack?: readonly ExecutionCall[];
  readonly source?: SourceLocation;
}

export interface ExecutionSnapshot {
  readonly input?: SerializedSnapshot;
  readonly index: number;
  readonly frameCount: number;
  readonly frame?: TraceFrame;
  readonly previousFrame?: TraceFrame;
  readonly playing: boolean;
  readonly reason:
    | "initial"
    | "append"
    | "seek"
    | "next"
    | "previous"
    | "play"
    | "pause"
    | "reset";
}

/** Records snapshots rather than retaining references to mutable algorithm values. */
export function createTraceRecorder(
  startId = 0,
  capture?: TraceCaptureOptions,
) {
  const serializer = createTraceSerializer(capture);
  const include = capture?.includeVariables ? new Set(capture.includeVariables) : undefined;
  const exclude = new Set(capture?.excludeVariables);
  const selectVariables = (variables: EmitEvent["variables"]) => {
    if (!include && exclude.size === 0) return variables;
    const selected = Object.create(null) as Record<string, unknown>;
    for (const key of Object.keys(variables)) {
      if ((include && !include.has(key)) || exclude.has(key)) continue;
      const descriptor = Object.getOwnPropertyDescriptor(variables, key);
      if (descriptor) Object.defineProperty(selected, key, descriptor);
    }
    return selected;
  };
  const frames: TraceFrame[] = [];
  const listeners = new Set<(frame: TraceFrame) => void>();
  return {
    emit(input: EmitEvent): TraceFrame {
      const id = startId + frames.length;
      if (!Number.isSafeInteger(id) || id < 0)
        throw new RangeError("Trace frame ID range exhausted");
      const frame: TraceFrame = Object.freeze({
        id,
        event: input.event,
        ...(input.stack
          ? {
              stack: Object.freeze(
                input.stack.map((call) => Object.freeze({ ...call })),
              ),
            }
          : {}),
        ...(input.registryKey === undefined
          ? {}
          : { registryKey: input.registryKey }),
        ...(input.source === undefined
          ? {}
          : { source: Object.freeze({ ...input.source }) }),
        variables: serializer.capture(selectVariables(input.variables)),
        ...(input.payload === undefined
          ? {}
          : { payload: serializer.capture(input.payload) }),
      });
      frames.push(frame);
      for (const listener of [...listeners]) listener(frame);
      return frame;
    },
    subscribe(listener: (frame: TraceFrame) => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getRecording(): ExecutionRecording {
      return { version: 1, frames: frames.slice() };
    },
  };
}

/** Owns navigation and playback, never executes algorithms or invokes emitters. */
export function createExecutionController(
  initialFrames: readonly TraceFrame[] = [],
  options: { readonly intervalMs?: number; readonly input?: SerializedSnapshot } = {},
): ReadableStore<ExecutionSnapshot> & {
  append(frame: TraceFrame): void;
  seek(index: number): void;
  next(): void;
  previous(): void;
  play(): void;
  pause(): void;
  reset(): void;
  getFrames(): readonly TraceFrame[];
  dispose(): void;
} {
  const intervalMs = options.intervalMs ?? 500;
  if (!(Number.isFinite(intervalMs) && intervalMs > 0))
    throw new RangeError("intervalMs must be positive");
  const frames = [...initialFrames];
  const listeners = new Set<() => void>();
  let disposed = false;
  let timer: ReturnType<typeof setInterval> | undefined;
  let index = frames.length ? 0 : -1;
  let snapshot: ExecutionSnapshot = {
    input: options.input,
    index,
    frameCount: frames.length,
    frame: frames[index],
    previousFrame: undefined,
    playing: false,
    reason: "initial",
  };

  const publish = (reason: ExecutionSnapshot["reason"]) => {
    if (disposed) return;
    snapshot = {
      input: options.input,
      index,
      frameCount: frames.length,
      frame: frames[index],
      previousFrame: index > 0 ? frames[index - 1] : undefined,
      playing: timer !== undefined,
      reason,
    };
    for (const listener of [...listeners]) listener();
  };

  const pause = () => {
    if (timer === undefined || disposed) return;
    clearInterval(timer);
    timer = undefined;
    publish("pause");
  };

  const seek = (next: number, reason: ExecutionSnapshot["reason"] = "seek") => {
    if (disposed) return;
    if (!Number.isInteger(next) || next < 0 || next >= frames.length) {
      throw new RangeError("Frame index is out of bounds");
    }
    if (index === next && reason === "seek") return;
    index = next;
    publish(reason);
  };

  return {
    getSnapshot: () => snapshot,
    subscribe(listener) {
      if (disposed) throw new Error("Controller has been disposed");
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getFrames: () => frames.slice(),
    append(frame) {
      if (disposed) return;
      frames.push(frame);
      if (index === -1) index = 0;
      publish("append");
    },
    seek: (next) => {
      pause();
      seek(next);
    },
    next() {
      pause();
      if (index + 1 < frames.length) seek(index + 1, "next");
    },
    previous() {
      pause();
      if (index > 0) seek(index - 1, "previous");
    },
    play() {
      if (disposed || timer !== undefined || frames.length === 0) return;
      if (index >= frames.length - 1) return;
      timer = setInterval(() => {
        if (index + 1 < frames.length) seek(index + 1, "play");
        if (index >= frames.length - 1) pause();
      }, intervalMs);
      publish("play");
    },
    pause,
    reset() {
      pause();
      index = frames.length ? 0 : -1;
      publish("reset");
    },
    dispose() {
      if (disposed) return;
      pause();
      disposed = true;
      listeners.clear();
    },
  };
}

/** Detach and freeze JSON recording data before exposing it to playback. */
function cloneRecordingFrames(frames: readonly TraceFrame[]): TraceFrame[] {
  if (!Array.isArray(frames)) throw new Error("Invalid recording frames");
  const clone = JSON.parse(JSON.stringify(frames)) as TraceFrame[];
  const freeze = (value: unknown): void => {
    if (value === null || typeof value !== "object") return;
    for (const child of Object.values(value)) freeze(child);
    Object.freeze(value);
  };
  for (const frame of clone) {
    if (!frame || typeof frame.event !== "string" || !frame.variables)
      throw new Error("Invalid recording frame");
    if (frame.registryKey !== undefined && typeof frame.registryKey !== "string")
      throw new Error("Invalid recording registry key");
    if (frame.source !== undefined && (!frame.source ||
      typeof frame.source.file !== "string" ||
      !Number.isSafeInteger(frame.source.line) || frame.source.line < 1 ||
      !Number.isSafeInteger(frame.source.column) || frame.source.column < 1
    )) throw new Error("Invalid recording source location");
    if (frame.stack !== undefined && !Array.isArray(frame.stack))
      throw new Error("Invalid recording stack");
    const ids = new Set<number>();
    for (const [index, call] of (frame.stack ?? []).entries()) {
      if (!call || !Number.isSafeInteger(call.id) || call.id < 0 ||
          typeof call.name !== "string" || ids.has(call.id) ||
          (index === 0 ? call.parentId !== undefined : call.parentId !== frame.stack![index - 1].id))
        throw new Error("Invalid recording call hierarchy");
      if (call.arguments !== undefined) restoreTraceSnapshot(call.arguments);
      ids.add(call.id);
    }
    restoreTraceSnapshot(frame.variables);
    if (frame.payload !== undefined) restoreTraceSnapshot(frame.payload);
    freeze(frame);
  }
  return clone;
}

import { validateRegistry } from "./registryTesting.js";

/** Validate and detach declarative registry data at the runtime boundary. */
function prepareRegistry(registry: Readonly<Record<string, unknown>> | undefined) {
  if (registry === undefined) return undefined;
  const diagnostics = validateRegistry(registry);
  if (diagnostics.length)
    throw new Error("Invalid registry: " + diagnostics.map(({ path, message }) => path + ": " + message).join("; "));
  const clone = JSON.parse(JSON.stringify(registry)) as Record<string, unknown>;
  const freeze = (value: unknown): void => {
    if (value === null || typeof value !== "object") return;
    for (const child of Object.values(value)) freeze(child);
    Object.freeze(value);
  };
  freeze(clone);
  return clone;
}

export interface ExecutionOptions {
  /** Optional error observer for custom emitters; absent means fail fast. */
  readonly onEmitterError?: (error: unknown, emitter: string, input: EmitEvent) => void;
  readonly context?: unknown;
  readonly input?: unknown;
  readonly recording?: ExecutionRecording;
  readonly capture?: TraceCaptureOptions;
  readonly registry?: Readonly<Record<string, unknown>>;
  readonly expressionProvider?: ExpressionProvider<BindingContext>;
  readonly intervalMs?: number;
}

/**
 * Small opt-in composition: algorithm code or a future instrumenter calls emit().
 * This does not evaluate arbitrary source code or automatically instrument it.
 */
export function createExecution(options: ExecutionOptions = {}) {
  const registry = prepareRegistry(options.registry);
  if (options.recording && options.recording.version !== 1)
    throw new Error("Unsupported recording version");
  // Imported recordings are JSON data, not live caller-owned state.
  const original = options.recording
    ? cloneRecordingFrames(options.recording.frames)
    : [];
  let lastFrameId = -1;
  let lastCallId = -1;
  for (const frame of original) {
    if (!Number.isSafeInteger(frame.id) || frame.id <= lastFrameId)
      throw new Error("Recording frame IDs must be increasing nonnegative safe integers");
    lastFrameId = frame.id;
    for (const call of frame.stack ?? []) {
      if (!Number.isSafeInteger(call.id) || call.id < 0)
        throw new Error("Invalid recording call ID");
      lastCallId = Math.max(lastCallId, call.id);
    }
  }
  if (lastFrameId === Number.MAX_SAFE_INTEGER || lastCallId === Number.MAX_SAFE_INTEGER)
    throw new Error("Recording ID range exhausted");
  const recordedInput = options.input !== undefined
    ? createTraceSerializer(options.capture).capture(options.input)
    : options.recording?.input !== undefined
      ? createTraceSerializer(options.capture).capture(restoreTraceSnapshot(options.recording.input))
      : undefined;
  const recorder = createTraceRecorder(
    lastFrameId + 1,
    options.capture,
  );
  const controller = createExecutionController(
    original,
    { intervalMs: options.intervalMs, input: recordedInput },
  );
  let latestFrame = original.at(-1);
  const forward = recorder.subscribe((frame) => {
    latestFrame = frame;
    controller.append(frame);
  });
  const emitters = new Map<string, (input: EmitEvent) => void>();
  let disposed = false;
  const stack: ExecutionCall[] = [];
  const synchronousParents: (ExecutionCallContext | undefined)[] = [];
  let nextCallId = lastCallId + 1;
  let pendingParent: ExecutionCallContext | undefined;

  return {
    controller,
    /** Explicit immutable context, safe to retain across await and yield. */
    createCallContext(
      name: string,
      parent?: ExecutionCallContext,
      args?: Readonly<Record<string, unknown>>,
    ): ExecutionCallContext {
      if (disposed) throw new Error("Execution has been disposed");
      const ancestors =
        parent?.stack ??
        (stack.length
          ? [...(synchronousParents.at(-1)?.stack ?? []), ...stack]
          : (pendingParent?.stack ?? []));
      if (!Number.isSafeInteger(nextCallId)) throw new RangeError("Call ID range exhausted");
      const call = Object.freeze({
        id: nextCallId++,
        name,
        parentId: ancestors.at(-1)?.id,
        ...(args === undefined ? {} : { arguments: createTraceSerializer(options.capture).capture(args) }),
      });
      return Object.freeze({ stack: Object.freeze([...ancestors, call]) });
    },
    /** Propagate a parent only during synchronous invocation, never across suspension. */
    invokeWithContext<T>(parent: ExecutionCallContext, invoke: () => T): T {
      if (disposed) throw new Error("Execution has been disposed");
      const previous = pendingParent;
      pendingParent = parent;
      try {
        return invoke();
      } finally {
        pendingParent = previous;
      }
    },
    enterCall(name: string, args?: Readonly<Record<string, unknown>>): number {
      if (disposed) throw new Error("Execution has been disposed");
      if (!Number.isSafeInteger(nextCallId)) throw new RangeError("Call ID range exhausted");
      const id = nextCallId++;
      const inherited = stack.length
        ? synchronousParents.at(-1)
        : pendingParent;
      synchronousParents.push(inherited);
      stack.push({
        id,
        name,
        parentId: stack.at(-1)?.id ?? inherited?.stack.at(-1)?.id,
        ...(args === undefined ? {} : { arguments: createTraceSerializer(options.capture).capture(args) }),
      });
      return id;
    },
    exitCall(id: number): void {
      if (stack.at(-1)?.id !== id)
        throw new Error("Unbalanced execution call stack");
      stack.pop();
      synchronousParents.pop();
    },
    recorder,
    emit(
      input: EmitEvent & {
        readonly emitter?: string;
        readonly callContext?: ExecutionCallContext;
      },
    ) {
      if (disposed) throw new Error("Execution has been disposed");
      const name = input.emitter ?? "trace";
      const key = input.registryKey ?? input.event;
      const entry =
        key !== undefined && registry && Object.hasOwn(registry, key)
          ? Object.getOwnPropertyDescriptor(registry, key)
          : undefined;
      if (entry && !("value" in entry))
        throw new Error("Registry accessors are not supported");
      const { callContext, ...event } = input;
      const captured = {
        ...event,
        stack: callContext?.stack ??
          input.stack ?? [
            ...(synchronousParents.at(-1)?.stack ?? pendingParent?.stack ?? []),
            ...stack,
          ],
      };
      const resolved = entry
        ? {
            ...captured,
            payload: resolveBindingDefinition(
              entry.value,
              {
                variables: input.variables,
                registry,
                source: input.source,
                context: options.context,
                input: recordedInput ? restoreTraceSnapshot(recordedInput) : undefined,
                previous: latestFrame
                  ? {
                      ...latestFrame,
                      variables: restoreTraceSnapshot(latestFrame.variables),
                      payload: latestFrame.payload
                        ? restoreTraceSnapshot(latestFrame.payload)
                        : undefined,
                    }
                  : undefined,
                frame: captured,
              },
              options.expressionProvider ??
                createPathExpressionProvider<BindingContext>(),
            ),
          }
        : captured;
      if (name === "trace") return recorder.emit(resolved);
      const handler = emitters.get(name);
      if (!handler) throw new Error("Unknown emitter: " + name);
      try {
        handler(resolved);
      } catch (error) {
        if (!options.onEmitterError) throw error;
        options.onEmitterError(error, name, resolved);
      }
      return undefined;
    },
    registerEmitter(name: string, handler: (input: EmitEvent) => void) {
      if (disposed) throw new Error("Execution has been disposed");
      if (name === "trace" || emitters.has(name))
        throw new Error("Emitter name is reserved or already registered");
      emitters.set(name, handler);
      return () => {
        if (emitters.get(name) === handler) emitters.delete(name);
      };
    },
    getRecording(): ExecutionRecording {
      return {
        version: 1,
        ...(recordedInput ? { input: recordedInput } : {}),
        frames: [...original, ...recorder.getRecording().frames],
      };
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      forward();
      emitters.clear();
      controller.dispose();
    },
  };
}

export interface ExecutionBindingsOptions<T> {
  readonly input?: unknown;
  readonly controller: ReadableStore<ExecutionSnapshot>;
  readonly bindings: BindingDefinition | ((context: BindingContext) => T);
  readonly registry?: Readonly<Record<string, unknown>>;
  readonly context?: unknown;
  readonly expressionProvider?: ExpressionProvider<BindingContext>;
  readonly transform?: (value: unknown, context: BindingContext) => T;
  readonly validate?: (value: unknown) => T;
  readonly lazy?: boolean;
}

/** Projects the current playback frame into the same context as live bindings. */
export function createExecutionFrameBindings<T>(
  options: ExecutionBindingsOptions<T>,
) {
  let registry = prepareRegistry(options.registry);
  let context = options.context;
  let previousSnapshot: ExecutionSnapshot | undefined;
  let previousContext: BindingContext | undefined;
  const source: ReadableStore<BindingContext> = {
    getSnapshot() {
      const snapshot = options.controller.getSnapshot();
      if (snapshot === previousSnapshot && previousContext)
        return previousContext;
      previousSnapshot = snapshot;
      const variables = snapshot.frame
        ? (restoreTraceSnapshot(snapshot.frame.variables) as Record<
            string,
            unknown
          >)
        : {};
      const previousVariables = snapshot.previousFrame
        ? restoreTraceSnapshot(snapshot.previousFrame.variables)
        : undefined;
      previousContext = {
        variables,
        source: snapshot.frame?.source,
        frame: snapshot.frame
          ? {
              ...snapshot.frame,
              variables,
              payload: snapshot.frame.payload
                ? restoreTraceSnapshot(snapshot.frame.payload)
                : undefined,
            }
          : undefined,
        previous: snapshot.previousFrame
          ? {
              ...snapshot.previousFrame,
              variables: previousVariables,
              payload: snapshot.previousFrame.payload
                ? restoreTraceSnapshot(snapshot.previousFrame.payload)
                : undefined,
            }
          : undefined,
        registry,
        context,
        input: options.input !== undefined
          ? options.input
          : snapshot.input !== undefined
            ? restoreTraceSnapshot(snapshot.input)
            : undefined,
      };
      return previousContext;
    },
    subscribe: (listener) => options.controller.subscribe(listener),
  };
  const bindings = createExpressionBindings<BindingContext, T>({
    source,
    bindings: options.bindings,
    expressionProvider:
      options.expressionProvider ??
      createPathExpressionProvider<BindingContext>(),
    transform: options.transform,
    validate: options.validate,
    lazy: options.lazy,
  });
  return {
    ...bindings,
    /** Replace playback inputs without changing the selected execution frame. */
    setRegistry(next: Readonly<Record<string, unknown>> | undefined) {
      registry = prepareRegistry(next);
      previousContext = undefined;
      bindings.refresh();
    },
    setContext(next: unknown) {
      context = next;
      previousContext = undefined;
      bindings.refresh();
    },
  };
}
