import { useEffect, useState, useSyncExternalStore } from "react";
import { parse, parseExpression } from "@babel/parser";
import { transform } from "sucrase";
import {
  PreviewInteractive,
  PreviewInteractiveSource,
  PreviewInteractiveHeader,
  PreviewInteractiveContent,
} from "../../../../../src/components/PreviewInteractive/index.js";
import { createAstExpressionProvider } from "../../../../../src/components/ExecutionBindings/index.js";
import { useExecutionFrameBindings } from "../../../../../src/components/ExecutionBindingsReact/index.js";
import { recordSourceExecution } from "../../../../../src/components/ExecutionInstrumentation/index.js";

import bubbleRegistry from "./bubble-sort.json";
import mergeRegistry from "./merge-sort.json";
import listRegistry from "./circular-list.json";
import graphRegistry from "./dijkstra.json";
const registries = [bubbleRegistry, mergeRegistry, listRegistry, graphRegistry];
const examples = [
  {
    name: "Bubble Sort",
    source: `export function run(arr: number[]) {
  for (let i = 0; i < arr.length - 1; i++) {
    for (let j = 0; j < arr.length - i - 1; j++) {
      // @emit("trace", $registry.compare)
      if (arr[j] > arr[j + 1]) {
        [arr[j], arr[j + 1]] = [arr[j + 1], arr[j]];
        // @emit("trace", $registry.swap)
      }
    }
  }
  // @emit("trace", $registry.done)
  return arr;
}`,
    input: () => [5, 2, 4, 1],
  },
  {
    name: "Recursive Merge Sort",
    source: `export function run(arr: number[]): number[] {
  // @emit("trace", $registry.enter)
  if (arr.length < 2) return arr;
  const mid = Math.floor(arr.length / 2);
  const left = run(arr.slice(0, mid));
  const right = run(arr.slice(mid));
  const merged: number[] = [];
  while (left.length && right.length) {
    merged.push((left[0] <= right[0] ? left : right).shift()!);
    // @emit("trace", $registry.merge)
  }
  const result = merged.concat(left, right);
  // @emit("trace", $registry.done)
  return result;
}`,
    input: () => [5, 2, 4, 1],
  },
  {
    name: "Circular Linked List",
    source: `type Node = { value: number; next?: Node };
export function run(values: number[]) {
  let head: Node | undefined;
  let tail: Node | undefined;
  for (const value of values) {
    const node: Node = { value };
    if (!head) head = node;
    if (tail) tail.next = node;
    tail = node;
    tail.next = head;
    // @emit("trace", $registry.link)
  }
  return head;
}`,
    input: () => [10, 20, 30],
  },
  {
    name: "Dijkstra",
    source: `export function run(graph: Record<string, [string, number][]>) {
  const dist = new Map(Object.keys(graph).map(v => [v, Infinity]));
  const visited = new Set<string>();
  dist.set("A", 0);
  for (const _ of Object.keys(graph)) {
    let current: string | undefined;
    for (const v of Object.keys(graph)) {
      if (!visited.has(v) && (current === undefined || dist.get(v)! < dist.get(current)!)) current = v;
    }
    if (current === undefined || dist.get(current) === Infinity) break;
    visited.add(current);
    // @emit("trace", $registry.settle)
    for (const [neighbor, weight] of graph[current]) {
      const candidate = dist.get(current)! + weight;
      if (candidate < dist.get(neighbor)!) {
        dist.set(neighbor, candidate);
        // @emit("trace", $registry.relax)
      }
    }
  }
  return dist;
}`,
    input: () => ({
      A: [
        ["B", 4],
        ["C", 1],
      ],
      B: [],
      C: [["B", 2]],
    }),
  },
];

const expressionProvider = createAstExpressionProvider({
  parse: parseExpression,
});
type Mode = "explicit" | "automatic" | "hybrid";
const modes: readonly Mode[] = ["explicit", "automatic", "hybrid"];
function sourceFor(example: (typeof examples)[number], mode: Mode) {
  return mode === "automatic"
    ? example.source.replace(/^\s*\/\/ @emit[^\n]*\n/gm, "")
    : example.source;
}
async function record(example: (typeof examples)[number], mode: Mode) {
  return recordSourceExecution({
    source: sourceFor(example, mode),
    mode,
    fileName: "algorithm.ts",
    parse: (source) =>
      parse(source, { sourceType: "module", plugins: ["typescript"] }),
    trackCalls: true,
    execution: {
      expressionProvider,
      registry: registries[examples.indexOf(example)],
    },
    run(code, runtime) {
      // Only the fixed, bundled examples above are executable, never editor input.
      const exports: Record<string, unknown> = {};
      new Function(
        "exports",
        "__moyaTrace",
        transform(code, { transforms: ["typescript", "imports"] }).code,
      )(exports, runtime);
      return (exports.run as (input: unknown) => unknown)(example.input());
    },
  });
}
type Recording = Awaited<ReturnType<typeof record>>;

const visualizerBindings = {
  values: { expr: "$frame.payload.values" },
  active: { expr: "$frame.payload.active" },
  head: { expr: "$frame.payload.head" },
  distances: { expr: "$frame.payload.distances" },
  message: { expr: "$frame.payload.message" },
  current: { expr: "$frame.payload.current" },
  neighbor: { expr: "$frame.payload.neighbor" },
  activeValue: { expr: "$frame.payload.activeValue" },
  swapping: { expr: "$frame.payload.swapping" },
  visitedCount: { expr: "$frame.payload.visitedCount" },
  vertexCount: { expr: "$frame.payload.vertexCount" },
  distance: { expr: "$frame.payload.distance" },
  isVisited: { expr: "$frame.payload.isVisited" },
};
function Visualizer({
  recording,
  selected,
  mode,
}: {
  recording: Recording;
  selected: number;
  mode: Mode;
}) {
  const controller = recording.execution.controller;
  const snapshot = useSyncExternalStore(
    controller.subscribe,
    controller.getSnapshot,
    controller.getSnapshot,
  );
  const frame = snapshot.frame;
  const bound = useExecutionFrameBindings<{
    values?: number[];
    active?: number;
    head?: { value: number; next?: unknown };
    distances?: Map<string, number>;
    message?: string;
    current?: string;
    neighbor?: string;
    activeValue?: number;
    swapping?: boolean;
    visitedCount?: number;
    vertexCount?: number;
    distance?: number;
    isVisited?: boolean;
  }>({ controller, bindings: visualizerBindings, expressionProvider });
  const values = bound.status === "ready" ? (bound.props.values ?? []) : [];
  const active = bound.status === "ready" ? (bound.props.active ?? -1) : -1;
  const nodes: number[] = [];
  const seen = new Set<object>();
  let node = bound.status === "ready" ? bound.props.head : undefined;
  while (node && !seen.has(node)) {
    seen.add(node);
    nodes.push(node.value);
    node = node.next as typeof node;
  }
  return (
    <PreviewInteractive
      title={examples[selected].name + " — " + mode}
      layout="split-vertical"
    >
      <PreviewInteractiveHeader placement="top">
        <button
          type="button"
          onClick={() => controller.previous()}
          disabled={snapshot.index <= 0}
        >
          Previous
        </button>
        <button
          type="button"
          onClick={() =>
            snapshot.playing ? controller.pause() : controller.play()
          }
        >
          {snapshot.playing ? "Pause" : "Play"}
        </button>
        <button
          type="button"
          onClick={() => controller.next()}
          disabled={snapshot.index >= snapshot.frameCount - 1}
        >
          Next
        </button>
        <input
          aria-label="Execution step"
          type="range"
          min={0}
          max={Math.max(0, snapshot.frameCount - 1)}
          value={Math.max(0, snapshot.index)}
          onChange={(e) => controller.seek(Number(e.target.value))}
        />
        <output>
          {snapshot.index + 1} / {snapshot.frameCount}
        </output>
      </PreviewInteractiveHeader>
      <PreviewInteractiveSource
        files={{
          "algorithm.ts": sourceFor(examples[selected], mode),
          "annotations.json": JSON.stringify(registries[selected], null, 2),
        }}
        highlights={
          frame?.source
            ? [
                {
                  file: frame.source.file,
                  startLine: frame.source.line,
                  endLine: frame.source.line,
                },
              ]
            : []
        }
        lineNumbers
        scrollToLine
      />
      <PreviewInteractiveContent>
        <p aria-live="polite">
          {bound.status === "ready" ? bound.props.message : frame?.event}
        </p>
        {bound.status === "ready" && bound.props.swapping && (
          <p>Swap completed</p>
        )}
        {selected < 2 && (
          <p>
            {values.map((value, i) => (
              <span key={i}>
                {i === active || (i === active + 1 && active >= 0) ? (
                  <strong>[{String(value)}] </strong>
                ) : (
                  <span>[{String(value)}] </span>
                )}
              </span>
            ))}
          </p>
        )}
        {selected === 1 && (
          <ol aria-label="Call stack">
            {frame?.stack?.map((call) => (
              <li key={call.id}>
                {call.name} #{call.id}
              </li>
            ))}
          </ol>
        )}
        {selected === 2 && (
          <p>
            {nodes.map((value, i) => (
              <span key={i}>
                {i > 0 && " → "}
                {bound.status === "ready" &&
                bound.props.activeValue === value ? (
                  <strong>{value}</strong>
                ) : (
                  value
                )}
              </span>
            ))}
            {nodes.length > 0 && " → head"}
          </p>
        )}
        {selected === 3 && bound.status === "ready" && (
          <p>
            Visited: {bound.props.visitedCount ?? 0} /{" "}
            {bound.props.vertexCount ?? 0}
            {bound.props.distance !== undefined &&
              ` · Updated distance: ${bound.props.distance}`}
            {bound.props.isVisited !== undefined &&
              ` · Neighbor visited: ${bound.props.isVisited ? "yes" : "no"}`}
          </p>
        )}
        {selected === 3 &&
          bound.status === "ready" &&
          bound.props.distances instanceof Map && (
            <table>
              <thead>
                <tr>
                  <th>Node</th>
                  <th>Distance</th>
                </tr>
              </thead>
              <tbody>
                {Array.from(bound.props.distances, ([key, value]) => (
                  <tr key={String(key)}>
                    <td>
                      {bound.props.current === key ||
                      bound.props.neighbor === key ? (
                        <strong>{String(key)}</strong>
                      ) : (
                        String(key)
                      )}
                    </td>
                    <td>{String(value)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
      </PreviewInteractiveContent>
    </PreviewInteractive>
  );
}

function ModeExample({ selected, mode }: { selected: number; mode: Mode }) {
  const [recording, setRecording] = useState<Recording>();
  const [error, setError] = useState("");
  useEffect(() => {
    let cancelled = false;
    let owned: Recording | undefined;
    void record(examples[selected], mode).then(
      (result) => {
        if (cancelled) result.execution.dispose();
        else {
          owned = result;
          setRecording(result);
        }
      },
      (reason) => {
        if (!cancelled) setError(String(reason));
      },
    );
    return () => {
      cancelled = true;
      owned?.execution.dispose();
    };
  }, [selected, mode]);
  return error ? (
    <p role="alert">{error}</p>
  ) : recording ? (
    <Visualizer recording={recording} selected={selected} mode={mode} />
  ) : (
    <p>Recording execution…</p>
  );
}

export function AlgorithmExamples({ selected }: { selected: number }) {
  return (
    <>
      {modes.map((mode) => (
        <section key={selected + mode}>
          <h2>
            {mode === "explicit"
              ? "Explicit instrumentation"
              : mode === "automatic"
                ? "Automatic instrumentation"
                : "Hybrid instrumentation"}
          </h2>
          <p>
            {mode === "explicit"
              ? "Record only annotated semantic events."
              : mode === "automatic"
                ? "Record supported statements without annotations."
                : "Combine semantic events with automatic statement tracing."}
          </p>
          <ModeExample selected={selected} mode={mode} />
          <details>
            <summary>Developer-authored JSON registry</summary>
            <pre>{JSON.stringify(registries[selected], null, 2)}</pre>
          </details>
        </section>
      ))}
    </>
  );
}
