import { freezeJson } from "./freezeJson.js";
import {
  createTraceSerializer,
  restoreTraceSnapshot,
  validateTraceSnapshot,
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

/** Original source coordinates, using one-based line and column numbers. */
export interface SourceLocation {
  /** Original source file identifier. */
  readonly file: string;
  /** One-based source line. */
  readonly line: number;
  /** One-based source column. */
  readonly column: number;
}

/** Immutable function invocation metadata, including optional entry parameter snapshots. */
export interface ExecutionCall {
  /** Unique invocation identifier. */
  readonly id: number;
  /** Function or method display name. */
  readonly name: string;
  /** Parent invocation identifier, absent for root calls. */
  readonly parentId?: number;
  /** Serialized initialized parameter bindings at function entry. */
  readonly arguments?: SerializedSnapshot;
}

/** Explicit call ancestry that can be retained across asynchronous suspension. */
export interface ExecutionCallContext {
  readonly stack: readonly ExecutionCall[];
}

/** One recorded event with serialized variables and optional payload, source and call metadata. */
export interface TraceFrame {
  /** Monotonically increasing recording identifier. */
  readonly id: number;
  /** Developer-defined event name. */
  readonly event: string;
  /** Optional registry entry associated with the event. */
  readonly registryKey?: string;
  /** Call ancestry ordered from root to current invocation. */
  readonly stack?: readonly ExecutionCall[];
  /** Original source coordinates for editor highlighting. */
  readonly source?: SourceLocation;
  /** Captured lexical variables as a serialized graph. */
  readonly variables: SerializedSnapshot;
  /** Optional serialized event metadata. */
  readonly payload?: SerializedSnapshot;
}

function decodeFrame(frame: TraceFrame | undefined) {
  if (!frame) return undefined;
  return {
    ...frame,
    variables: restoreTraceSnapshot(frame.variables) as Record<string, unknown>,
    payload: frame.payload === undefined ? undefined : restoreTraceSnapshot(frame.payload),
  };
}

/** Portable versioned recording. Playback does not require the original algorithm. */
export interface ExecutionRecording {
  /** Recording schema version. */
  readonly version: 1;
  /** Optional serialized algorithm input. */
  readonly input?: SerializedSnapshot;
  /** Recorded frames in execution order. */
  readonly frames: readonly TraceFrame[];
}

/** Live event input before serialization. Values are captured by the recorder. */
export interface EmitEvent {
  /** Developer-defined event name. */
  readonly event: string;
  /** Live lexical values to capture. */
  readonly variables: Readonly<Record<string, unknown>>;
  /** Optional developer-defined metadata. */
  readonly payload?: unknown;
  /** Registry entry override; defaults to the event name. */
  readonly registryKey?: string;
  /** Optional explicit call ancestry. */
  readonly stack?: readonly ExecutionCall[];
  /** Original source location. */
  readonly source?: SourceLocation;
}

/** Current controller state. The previous frame is the preceding recorded frame, not the last visited frame. */
export interface ExecutionSnapshot {
  /** Serialized algorithm input, when available. */
  readonly input?: SerializedSnapshot;
  /** Zero-based selected frame index, or -1 for an empty recording. */
  readonly index: number;
  /** Number of available recorded frames. */
  readonly frameCount: number;
  /** Currently selected recorded frame. */
  readonly frame?: TraceFrame;
  /** Frame immediately preceding the selected frame. */
  readonly previousFrame?: TraceFrame;
  /** Whether automatic playback is active. */
  readonly playing: boolean;
  /** Operation that produced this snapshot. */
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
  /** Append a recorded frame without executing source or invoking emitters. */
  append(frame: TraceFrame): void;
  /** Select a zero-based frame index. Throws RangeError for an invalid index. */
  seek(index: number): void;
  /** Pause playback and advance one frame, if available. */
  next(): void;
  /** Pause playback and select the preceding frame, if available. */
  previous(): void;
  /** Advance through recorded frames at the configured interval. */
  play(): void;
  /** Stop automatic playback without changing the selected frame. */
  pause(): void;
  /** Pause and select the first frame, or the empty state. */
  reset(): void;
  /** Return a detached array of recorded frame references. */
  getFrames(): readonly TraceFrame[];
  /** Stop playback and release subscriptions. */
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
      if (call.arguments !== undefined) validateTraceSnapshot(call.arguments);
      ids.add(call.id);
    }
    validateTraceSnapshot(frame.variables);
    if (frame.payload !== undefined) validateTraceSnapshot(frame.payload);
    freezeJson(frame);
  }
  return clone;
}

import { prepareRegistry as prepareRegistryData } from "./registryTesting.js";

/** Validate and detach declarative registry data at the runtime boundary. */
function prepareRegistry(registry: Readonly<Record<string, unknown>> | undefined) {
  return registry === undefined ? undefined : prepareRegistryData(registry);
}

/** Configuration for headless execution, recording and custom emitters. */
export interface ExecutionOptions {
  /** Optional error observer for custom emitters; absent means fail fast. */
  readonly onEmitterError?: (error: unknown, emitter: string, input: EmitEvent) => void;
  readonly context?: unknown;
  readonly input?: unknown;
  /** Optional version-one recording to restore and extend. */
  readonly recording?: ExecutionRecording;
  /** Control serialization limits, redaction and variable selection. */
  readonly capture?: TraceCaptureOptions;
  readonly registry?: Readonly<Record<string, unknown>>;
  readonly expressionProvider?: ExpressionProvider<BindingContext>;
  /** Playback interval in milliseconds. Defaults to 500. */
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
  const argumentSerializer = createTraceSerializer(options.capture);
  const allocateCall = (name: string, parentId: number | undefined, args?: Readonly<Record<string, unknown>>): ExecutionCall => {
    if (!Number.isSafeInteger(nextCallId)) throw new RangeError("Call ID range exhausted");
    const captured = args === undefined ? undefined : argumentSerializer.capture(args);
    return Object.freeze({ id: nextCallId++, name, parentId,
      ...(captured === undefined ? {} : { arguments: captured }) });
  };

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
      const call = allocateCall(name, ancestors.at(-1)?.id, args);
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
    /** Capture initialized parameter bindings and push a synchronous call. Returns its unique call ID. */
    enterCall(name: string, args?: Readonly<Record<string, unknown>>): number {
      if (disposed) throw new Error("Execution has been disposed");
      const inherited = stack.length ? synchronousParents.at(-1) : pendingParent;
      const call = allocateCall(name, stack.at(-1)?.id ?? inherited?.stack.at(-1)?.id, args);
      synchronousParents.push(inherited);
      stack.push(call);
      return call.id;
    },
    /** Close the most recent synchronous call. Throws if the stack is unbalanced. */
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
                previous: decodeFrame(latestFrame),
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
    /** Register a custom event handler. Returns an unregister callback; duplicate or reserved names throw. */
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

/** Options for projecting selected playback frames into consumer props. */
export interface ExecutionBindingsOptions<T> {
  readonly input?: unknown;
  /** External store supplying the selected playback frame. */
  readonly controller: ReadableStore<ExecutionSnapshot>;
  /** Declarative props definition or trusted projection function. */
  readonly bindings: BindingDefinition | ((context: BindingContext) => T);
  readonly registry?: Readonly<Record<string, unknown>>;
  readonly context?: unknown;
  readonly expressionProvider?: ExpressionProvider<BindingContext>;
  /** Optional projection applied after expression resolution and before validation. */
  readonly transform?: (value: unknown, context: BindingContext) => T;
  /** Optional consumer-specific props validation or normalization. */
  readonly validate?: (value: unknown) => T;
  /** Defer source subscriptions until a consumer subscribes. */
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
      const frame = decodeFrame(snapshot.frame);
      previousContext = {
        variables: frame?.variables ?? {},
        source: frame?.source,
        frame,
        previous: decodeFrame(snapshot.previousFrame),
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
    /** Replace consumer metadata and refresh bindings without advancing playback. */
    setContext(next: unknown) {
      context = next;
      previousContext = undefined;
      bindings.refresh();
    },
  };
}
