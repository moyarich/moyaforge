# Execution bindings and TypeScript instrumentation

This is an opt-in, incremental implementation of [issue #370](https://github.com/moyarich/moyaforge/issues/370). It is not tied to Monaco, the preview layout, or any visualizer implementation.

## Existing APIs

- `@moyarich/moyaforge-ui/components/ExecutionBindings`: headless recorder, serializer, playback controller, expression bindings and `createExecution`.
- `@moyarich/moyaforge-ui/components/ExecutionInstrumentation`: opt-in TypeScript AST source transformation; the caller supplies a TypeScript-capable AST parser.
- `@moyarich/moyaforge-ui/components/ExecutionBindingsReact`: optional React hook. The headless exports do not import React.

## Data flow

```mermaid
flowchart TD
    A[Real algorithm source] --> B[Instrumentation provider]
    B --> X[Consumer-owned execution host]
    X --> C[Captured execution snapshots]
    C --> D[Selected playback frame]
    R[Optional JSON registry] --> E[Declarative bindings]
    D --> E
    D --> F[Custom binding function]
    G[Expression provider] --> E
    E --> H[Optional TypeScript transformation]
    F --> H
    H --> I[Optional props validation]
    I --> J[Cached binding snapshot]
    J --> K[React visualizer]
    J --> L[Imperative visualizer]
    J --> M[Other consumers]
    D --> N[Source highlighting]
    D --> O[Variable inspector]
```

The execution host runs the instrumented algorithm. Playback selects captured frames without rerunning source or emitters. Declarative bindings and custom binding functions are alternative inputs to the optional transformation stage; validation is also optional. Source highlighting and variable inspection consume the selected frame independently of visualizer bindings.

## End-to-end integration

```ts
import { parse } from "@babel/parser";
import {
  createExecution,
  createExecutionFrameBindings,
} from "@moyarich/moyaforge-ui/components/ExecutionBindings";
import { instrumentTypeScript } from "@moyarich/moyaforge-ui/components/ExecutionInstrumentation";

const source = `
export function bubbleSort(arr: number[]) {
  for (let i = 0; i < arr.length; i++) {
    for (let j = 0; j < arr.length - i - 1; j++) {
      // @emit("trace", $registry.compare)
      if (arr[j] > arr[j + 1]) {
        [arr[j], arr[j + 1]] = [arr[j + 1], arr[j]];
        // @emit("trace", $registry.swap)
      }
    }
  }
  return arr;
}
`;

const execution = createExecution();
const instrumented = instrumentTypeScript({
  source,
  fileName: "bubbleSort.ts",
  parse: (input) =>
    parse(input, { sourceType: "module", plugins: ["typescript"] }),
});

// The execution host compiles (e.g. with Sucrase) and executes instrumented.code, injecting
// '__moyaTrace' as execution. This library deliberately does NOT execute
// arbitrary source or provide a sandbox. See the controlled test fixtures.
const bindings = createExecutionFrameBindings({
  controller: execution.controller,
  bindings: {
    values: { expr: "$variables.arr" },
    activeIndex: { expr: "$variables.j" },
  },
});

const unsubscribe = bindings.subscribe(() => {
  const state = bindings.getSnapshot();
  if (state.status === "ready") {
    // <ArrayVisualizer values={state.props.values} ... />
    console.log(state.props);
  }
});

// Playback and source decorations are independent consumers.
execution.controller.next();
execution.controller.seek(0);

unsubscribe();
bindings.dispose();
execution.dispose();
```

The path evaluator deliberately supports only safe property lookup expressions (e.g. `$variables.arr`, `$frame.event`). For calculated expressions, conditions, arrays or transformations, use `createAstExpressionProvider({ parse: parseExpression })` with a Babel-compatible expression parser, provide a dedicated `ExpressionProvider` implementation or a trusted TypeScript binding function. The runtime never executes expression strings as JavaScript.

## Key contracts

- **Algorithm owns execution:** the instrumenter inserts hooks into the _same_ source rather than maintaining a manually duplicated trace implementation.
- **Capture is immutable in meaning:** emitted frames hold serialized values from the moment of emission; later algorithm mutations do not change recorded values.
- **Binding adapter owns reactivity:** a controller seek updates all subscribed adapters, and visualizers receive plain props.
- **Playback does not re-execute:** seeking and playing frames never invokes the algorithm or custom execution emitters.
- **Instrumentation is opt-in:** uninstrumented TypeScript source remains valid as-is.
- **Object graph identity:** serialized references preserve cycles, shared objects, Map, Set, Date, bigint and non-finite numbers; IDs remain stable between captures from the same serializer.

## Trace snapshot schema and capture policies

Each serialized snapshot contains two required fields: `root` and `heap`, plus optional `truncatedEntries` metadata. The root is a scalar, tagged special value, or reference into the heap. The heap contains the captured object graph. The `truncatedEntries` array identifies heap nodes whose entries were omitted because of `maxEntries`.

For example, capturing `[10, 20]` with `createTraceSerializer({ maxEntries: 1 })` produces:

```json
{
  "root": { "$ref": "object-1" },
  "heap": {
    "object-1": { "kind": "array", "items": [10] }
  },
  "truncatedEntries": ["object-1"]
}
```

- `maxEntries` limits entries per array, object, Map or Set. When no collection entries are omitted, the serializer omits `truncatedEntries`; omitted entries are not restored.
- `maxDepth`, `maxObjects` and `maxStringLength` limit capture and represent omitted values with the `{"$type":"truncated"}` marker.
- `redactKeys` redacts matching object property names, string Map keys' associated values, and array indices expressed as strings (for example, `"0"`). Redacted values use the `{"$type":"redacted"}` marker. Property accessors are not invoked during capture.
- `includeVariables` and `excludeVariables` filter top-level recorder variables; exclusion takes precedence.
- `validateTraceSnapshot` validates serialized nodes, markers, references and truncation metadata. `restoreTraceSnapshot` validates before reconstructing a detached graph. Redacted and truncated value markers restore as `undefined`; inspect the serialized snapshot to distinguish them from ordinary undefined values.

### Schema compatibility

This is an evolving initial-release contract. Backward compatibility with earlier experimental snapshot formats is not required. Absent `truncatedEntries` means no collection entries were omitted by `maxEntries`; this is part of the current schema, not a legacy fallback. When present, truncation metadata must contain unique IDs referencing existing heap nodes. Regenerate recordings using the current serializer rather than relying on legacy fallbacks or migration layers.

## Current limitations

This initial transformer supports standalone single-line `@emit` comments inside statement blocks and switch clauses. Switch cases share lexical scope; guarded reads avoid introducing temporal dead zone errors, and fallthrough retains normal execution order. It captures syntactically visible parameters, previously declared variables, loop variables and method `this`. Automatic and hybrid statement tracing, opt-in synchronous function call tracking with finally cleanup, and configurable capture limits and named-property redaction are available. Full compiler-checked lexical capture, asynchronous call ordering, and a production sandbox remain unsupported.

A production integration must choose its own trusted execution environment and avoid running arbitrary third-party source in the application process. The TypeScript-capable AST parser is caller-provided (the examples use Babel parser), not loaded by the headless core. TypeScript 7 does not expose the older JavaScript compiler API, so this integration intentionally does not rely on it.

The same controller can be used with manually emitted frames or imported `ExecutionRecording` JSON. Serializers and expression providers are extensible through separate contracts; more advanced implementations can be added without changing visualizer props.

## Simplified recording and visualizer presets

```ts
const recording = await recordSourceExecution({
  source,
  parse: (input) =>
    parse(input, { sourceType: "module", plugins: ["typescript"] }),
  mode: "hybrid",
  trackCalls: true,
  execution: {
    expressionProvider: createAstExpressionProvider({ parse: parseExpression }),
    capture: { maxDepth: 32, redactKeys: ["token"] },
  },
  run: executionHost,
});
const bindings = recording.bind({
  bindings: createVisualizerBindings("array", {
    activeIndices: {
      expr: '$frame.event == "compare" || $frame.event == "swap" ? [$variables.j, $variables.j + 1] : []',
    },
  }),
});
```

Import `recordSourceExecution` from ExecutionInstrumentation and `createAstExpressionProvider` and `createVisualizerBindings` from ExecutionBindings. The host is responsible for compilation and execution. Presets are plain binding definitions; they do not render UI. Dispose bindings and execution when the consumer unmounts.

### Updating playback inputs

Headless bindings returned by `createExecutionFrameBindings` expose `setRegistry(next)` and `setContext(next)`. These replace inputs for that binding instance and reevaluate the selected frame without executing the algorithm, emitting events, or moving the controller. Other bindings sharing the controller retain their own inputs. Replace input objects rather than mutating them in place.

### Custom emitter failures

By default, custom emitter exceptions propagate to the caller. Supply `createExecution({ onEmitterError(error, emitter, input) { ... } })` to observe synchronous custom handler failures and continue execution. Registry resolution errors, unknown emitters, trace recorder errors and exceptions thrown by the observer still propagate.

## Algorithm-agnostic projections

Registry entries describe arbitrary JSON-compatible metadata and expression references, not algorithm-specific schemas. Resolved runtime data can contain collections and cyclic references. Use an optional `transform(resolved, context)` callback to combine declarative bindings with developer-authored TypeScript projections. The callback runs after expression resolution and before optional validation, on the selected playback context. It should project captured state rather than rerun the algorithm. Custom expression providers and imperative consumers remain independent of this projection. No version wrapper is required for ordinary registry objects.
