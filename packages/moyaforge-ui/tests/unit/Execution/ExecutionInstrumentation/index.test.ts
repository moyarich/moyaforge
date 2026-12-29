import { describe, expect, it } from "vitest";
import { parse } from "@babel/parser";
import { transform } from "sucrase";
import { instrumentTypeScript } from "../../../../src/components/ExecutionInstrumentation/index.js";
import {
  createExecution,
  restoreTraceSnapshot,
} from "../../../../src/components/ExecutionBindings/index.js";

const parseTypeScript = (source: string) =>
  parse(source, { sourceType: "module", plugins: ["typescript"] });

function load<T>(
  source: string,
  exportName: string,
  execution: ReturnType<typeof createExecution>,
): {
  implementation: T;
  lines: number[];
  code: string;
} {
  const result = instrumentTypeScript({
    source,
    parse: parseTypeScript,
    fileName: "example.ts",
  });
  const compiled = transform(result.code, {
    transforms: ["typescript", "imports"],
  }).code;
  const exports: Record<string, unknown> = {};
  // Only locally controlled fixtures are evaluated. The instrumenter itself
  // does not execute code, and production consumers must use their own sandbox.
  const evaluate = new Function("exports", "__moyaTrace", compiled);
  evaluate(exports, execution);
  return {
    implementation: exports[exportName] as T,
    lines: result.directives.map((directive) => directive.line),
    code: result.code,
  };
}

describe("TypeScript instrumentation", () => {
  it("traces actual bubble sort comparisons and post-mutation swaps", () => {
    const execution = createExecution();
    const source = `
export function bubbleSort(arr: number[]): number[] {
  for (let i = 0; i < arr.length - 1; i++) {
    for (let j = 0; j < arr.length - i - 1; j++) {
      // @emit("trace", $registry.compare)
      if (arr[j] > arr[j + 1]) {
        [arr[j], arr[j + 1]] = [arr[j + 1], arr[j]];
        // @emit("trace", $registry.swap)
      }
    }
  }
  return arr;
}`;
    const { implementation: sort, lines } = load<(arr: number[]) => number[]>(
      source,
      "bubbleSort",
      execution,
    );
    expect(sort([3, 1, 2])).toEqual([1, 2, 3]);
    const frames = execution.getRecording().frames;
    expect(
      frames.filter((frame) => frame.event === "compare").length,
    ).toBeGreaterThan(0);
    const swap = frames.find((frame) => frame.event === "swap");
    expect(swap).toBeDefined();
    const variables = restoreTraceSnapshot(swap!.variables) as {
      arr: number[];
      j: number;
    };
    expect(variables.arr).toEqual([1, 3, 2]);
    expect(variables.j).toBe(0);
    expect(swap!.source?.line).toBe(lines[1]);
    execution.dispose();
  });

  it("isolates recursive merge sort call scopes while using the same recorder", () => {
    const execution = createExecution();
    const source = `
export function mergeSort(arr: number[]): number[] {
  // @emit("trace", $registry.enter)
  if (arr.length <= 1) return arr.slice();
  const middle = Math.floor(arr.length / 2);
  const left = mergeSort(arr.slice(0, middle));
  const right = mergeSort(arr.slice(middle));
  const merged: number[] = [];
  let i = 0;
  let j = 0;
  while (i < left.length && j < right.length) {
    // @emit("trace", $registry.compare)
    merged.push(left[i] <= right[j] ? left[i++] : right[j++]);
    // @emit("trace", $registry.append)
  }
  while (i < left.length) merged.push(left[i++]);
  while (j < right.length) merged.push(right[j++]);
  // @emit("trace", $registry.merge)
  return merged;
}`;
    const { implementation: sort } = load<(arr: number[]) => number[]>(
      source,
      "mergeSort",
      execution,
    );
    expect(sort([7, 3, 5, 1, 2])).toEqual([1, 2, 3, 5, 7]);
    const enters = execution
      .getRecording()
      .frames.filter((frame) => frame.event === "enter");
    expect(enters.length).toBeGreaterThan(3);
    const sizes = enters.map(
      (frame) =>
        (restoreTraceSnapshot(frame.variables) as { arr: number[] }).arr.length,
    );
    expect(sizes).toContain(1);
    expect(sizes).toContain(5);
    execution.dispose();
  });

  it("captures a circular linked list's this reference and cycles", () => {
    const execution = createExecution();
    const source = `
class Node {
  next: Node;
  value: number;
  constructor(value: number) { this.value = value; this.next = this; }
}
export class CircularList {
  head: Node | null = null;
  tail: Node | null = null;
  append(value: number) {
    const node = new Node(value);
    // @emit("trace", $registry.allocate)
    if (!this.head || !this.tail) {
      this.head = this.tail = node;
    } else {
      node.next = this.head;
      this.tail.next = node;
      this.tail = node;
    }
    // @emit("trace", $registry.link)
  }
}`;
    const { implementation: List } = load<
      new () => {
        append(value: number): void;
        head: { value: number; next: unknown };
        tail: { value: number; next: unknown };
      }
    >(source, "CircularList", execution);
    const list = new List();
    list.append(10);
    list.append(20);
    expect(list.tail.next).toBe(list.head);
    const links = execution
      .getRecording()
      .frames.filter((frame) => frame.event === "link");
    expect(links).toHaveLength(2);
    const state = restoreTraceSnapshot(links[1].variables) as {
      this: { head: { value: number; next: unknown }; tail: { next: unknown } };
    };
    expect(state.this.head.value).toBe(10);
    expect(state.this.tail.next).toBe(state.this.head);
    execution.dispose();
  });

  it("captures Dijkstra's graph, Map/Set and relaxation events", () => {
    const execution = createExecution();
    const source = `
type Graph = Record<string, Array<{ to: string; weight: number }>>;
export function dijkstra(graph: Graph, start: string) {
  const vertices = Object.keys(graph);
  const dist = new Map(vertices.map(v => [v, Infinity]));
  const visited = new Set<string>();
  dist.set(start, 0);
  while (visited.size < vertices.length) {
    let current: string | undefined;
    let minimum = Infinity;
    for (const vertex of vertices) {
      const distance = dist.get(vertex)!;
      if (!visited.has(vertex) && distance < minimum) {
        minimum = distance;
        current = vertex;
      }
    }
    if (current === undefined) break;
    visited.add(current);
    // @emit("trace", $registry.settle)
    for (const edge of graph[current]) {
      const candidate = minimum + edge.weight;
      if (!visited.has(edge.to) && candidate < dist.get(edge.to)!) {
        dist.set(edge.to, candidate);
        // @emit("trace", $registry.relax)
      }
    }
  }
  return dist;
}`;
    const { implementation: shortest } = load<
      (
        graph: Record<string, Array<{ to: string; weight: number }>>,
        start: string,
      ) => Map<string, number>
    >(source, "dijkstra", execution);
    const graph = {
      A: [
        { to: "B", weight: 2 },
        { to: "C", weight: 8 },
      ],
      B: [{ to: "C", weight: 3 }],
      C: [],
      D: [],
    };
    const dist = shortest(graph, "A");
    expect(Object.fromEntries(dist)).toEqual({ A: 0, B: 2, C: 5, D: Infinity });
    const relax = execution
      .getRecording()
      .frames.filter((frame) => frame.event === "relax");
    expect(relax.length).toBeGreaterThan(1);
    const last = restoreTraceSnapshot(relax[relax.length - 1].variables) as {
      dist: Map<string, number>;
      visited: Set<string>;
    };
    expect(last.dist.get("C")).toBe(5);
    expect(last.visited.has("A")).toBe(true);
    execution.dispose();
  });

  it("ignores strings resembling directive comments", () => {
    const source = 'const value = "// @emit(\\\"trace\\\", $registry.fake)";';
    const result = instrumentTypeScript({ source, parse: parseTypeScript });
    expect(result.directives).toHaveLength(0);
  });
});

describe("automatic and hybrid instrumentation", () => {
  it("records supported statements without annotations and filters by statement type", () => {
    const source =
      "export function run(n: number) { const x = n + 1; return x; }";
    const execution = createExecution();
    const result = instrumentTypeScript({
      source,
      parse: parseTypeScript,
      mode: "automatic",
      shouldTrace: (statement) => statement.type === "ReturnStatement",
    });
    const exports: Record<string, unknown> = {};
    new Function(
      "exports",
      "__moyaTrace",
      transform(result.code, { transforms: ["typescript", "imports"] }).code,
    )(exports, execution);
    expect((exports.run as (n: number) => number)(4)).toBe(5);
    const frames = execution.getRecording().frames;
    expect(frames).toHaveLength(1);
    expect(frames[0].event).toBe("statement");
    expect(restoreTraceSnapshot(frames[0].variables)).toMatchObject({
      n: 4,
      x: 5,
    });
    execution.dispose();
  });

  it("uses explicit events instead of duplicate automatic hooks", () => {
    const source = `export function run(n: number) {
      // @emit("trace", $registry.increment)
      n++;
      return n;
    }`;
    const execution = createExecution();
    const result = instrumentTypeScript({
      source,
      parse: parseTypeScript,
      mode: "hybrid",
    });
    const exports: Record<string, unknown> = {};
    new Function(
      "exports",
      "__moyaTrace",
      transform(result.code, { transforms: ["typescript", "imports"] }).code,
    )(exports, execution);
    expect((exports.run as (n: number) => number)(4)).toBe(5);
    expect(execution.getRecording().frames.map((frame) => frame.event)).toEqual(
      ["increment", "statement"],
    );
    execution.dispose();
  });
});

describe("call tracking and lexical shadowing", () => {
  it("tracks recursive calls and unwinds on exceptions", () => {
    const source = `export function run(n: number): number {
      // @emit("trace", $registry.enter)
      if (n === 0) throw new Error("base");
      return run(n - 1);
    }`;
    const execution = createExecution();
    const result = instrumentTypeScript({
      source,
      parse: parseTypeScript,
      trackCalls: true,
    });
    const exports: Record<string, unknown> = {};
    new Function(
      "exports",
      "__moyaTrace",
      transform(result.code, { transforms: ["typescript", "imports"] }).code,
    )(exports, execution);
    expect(() => (exports.run as (n: number) => number)(2)).toThrow("base");
    const frames = execution.getRecording().frames;
    expect(frames.map((frame) => frame.stack?.length)).toEqual([1, 2, 3]);
    expect(frames[2].stack?.[2].parentId).toBe(frames[1].stack?.[1].id);
    execution.emit({ event: "outside", variables: {} });
    expect(execution.getRecording().frames.at(-1)?.stack).toEqual([]);
    execution.dispose();
  });
  it("does not read an outer binding shadowed by a later local declaration", () => {
    const source = `export function run(n: number) {
      {
        // @emit("trace", $registry.before)
        const n = 2;
        // @emit("trace", $registry.after)
        return n;
      }
    }`;
    const execution = createExecution();
    const { implementation } = load<(n: number) => number>(
      source,
      "run",
      execution,
    );
    expect(implementation(9)).toBe(2);
    const frames = execution.getRecording().frames;
    expect(restoreTraceSnapshot(frames[0].variables)).not.toHaveProperty("n");
    expect(restoreTraceSnapshot(frames[1].variables)).toMatchObject({ n: 2 });
    execution.dispose();
  });
});

describe("lexical capture", () => {
  it("captures hoisted var and omits outer lexical bindings until initialized", () => {
    const execution = createExecution();
    const { implementation } = load<() => number>(
      `
export function run() {
  inspect();
  if (true) { var count = 10; }
  const later = 20;
  inspect();
  function inspect() {
    // @emit("trace", $registry.inspect)
  }
  return count + later;
}
`,
      "run",
      execution,
    );
    expect(implementation()).toBe(30);
    const frames = execution.getRecording().frames;
    const first = restoreTraceSnapshot(frames[0].variables) as Record<
      string,
      unknown
    >;
    const second = restoreTraceSnapshot(frames[1].variables) as Record<
      string,
      unknown
    >;
    expect(Object.hasOwn(first, "count")).toBe(true);
    expect(first.count).toBeUndefined();
    expect(Object.hasOwn(first, "later")).toBe(false);
    expect(second.count).toBe(10);
    expect(second.later).toBe(20);
    execution.dispose();
  });
});

it("discovers value imports but excludes type-only imports", () => {
  const { code } = instrumentTypeScript({
    parse: parseTypeScript,
    source: `
import { compare as cmp, type Options } from "./utils";
import type { Config } from "./config";
export function run() {
  // @emit("trace", $registry.start)
  return cmp(1, 2);
}
`,
  });
  expect(code).toContain('["cmp"] = cmp');
  expect(code).not.toContain('["Options"] = Options');
  expect(code).not.toContain('["Config"] = Config');
});

describe("suspended invocation contexts", () => {
  function loadTracked(
    source: string,
    execution: ReturnType<typeof createExecution>,
  ) {
    const { code } = instrumentTypeScript({
      source,
      parse: parseTypeScript,
      trackCalls: true,
    });
    const exports: Record<string, unknown> = {};
    new Function(
      "exports",
      "__moyaTrace",
      transform(code, { transforms: ["typescript", "imports"] }).code,
    )(exports, execution);
    return exports;
  }
  it("keeps overlapping async invocations distinct across await", async () => {
    const execution = createExecution({ capture: { opaqueValues: true } });
    const { run } = loadTracked(
      `
export async function run(id: number, gate: Promise<void>) {
  // @emit("trace", $registry.start)
  await gate;
  // @emit("trace", $registry.end)
  return id;
}
`,
      execution,
    ) as { run: (id: number, gate: Promise<void>) => Promise<number> };
    let release!: () => void;
    const first = run(
      1,
      new Promise<void>((resolve) => {
        release = resolve;
      }),
    );
    expect(await run(2, Promise.resolve())).toBe(2);
    release();
    expect(await first).toBe(1);
    const frames = execution.getRecording().frames;
    expect(frames.map((frame) => frame.event)).toEqual([
      "start",
      "start",
      "end",
      "end",
    ]);
    const ids = frames.map((frame) => frame.stack?.at(-1)?.id);
    expect(ids[0]).toBeDefined();
    expect(ids[0]).not.toBe(ids[1]);
    expect(ids[0]).toBe(ids[3]);
    expect(ids[1]).toBe(ids[2]);
    execution.dispose();
  });
  it("keeps interleaved generators distinct across yield", () => {
    const execution = createExecution();
    const { run } = loadTracked(
      `
export function* run(id: number) {
  // @emit("trace", $registry.start)
  yield id;
  // @emit("trace", $registry.end)
  return id;
}
`,
      execution,
    ) as { run: (id: number) => Generator<number, number> };
    const a = run(1),
      b = run(2);
    expect(a.next().value).toBe(1);
    expect(b.next().value).toBe(2);
    b.next();
    a.next();
    const ids = execution
      .getRecording()
      .frames.map((frame) => frame.stack?.at(-1)?.id);
    expect(ids).toHaveLength(4);
    expect(ids[0]).toBeDefined();
    expect(ids[0]).not.toBe(ids[1]);
    expect(ids[0]).toBe(ids[3]);
    expect(ids[1]).toBe(ids[2]);
    execution.dispose();
  });
});

it("propagates ancestry through async and synchronous direct calls", async () => {
  const execution = createExecution({ capture: { opaqueValues: true } });
  const { code } = instrumentTypeScript({
    parse: parseTypeScript,
    trackCalls: true,
    source: `
export async function run() {
  await child();
}
async function child() {
  await Promise.resolve();
  helper(10);
}
function helper(value: number) {
  // @emit("trace", $registry.helper)
  return value * 2;
}
`,
  });
  const exports: Record<string, unknown> = {};
  new Function(
    "exports",
    "__moyaTrace",
    transform(code, { transforms: ["typescript", "imports"] }).code,
  )(exports, execution);
  await (exports.run as () => Promise<void>)();
  const frame = execution.getRecording().frames[0];
  expect(frame.stack?.map((call) => call.name)).toEqual([
    "run",
    "child",
    "helper",
  ]);
  expect(frame.stack?.[1].parentId).toBe(frame.stack?.[0].id);
  expect(frame.stack?.[2].parentId).toBe(frame.stack?.[1].id);
  execution.dispose();
});

it("captures switch case bindings without reading shadowed outer values", () => {
  const execution = createExecution();
  const { code } = instrumentTypeScript({
    parse: parseTypeScript,
    mode: "automatic",
    shouldTrace: (statement) => statement.type === "ReturnStatement",
    source: `
export function run(choice: number, value: number) {
  switch (choice) {
    case 0:
      const value = 42;
      return value;
    case 1:
      return choice;
    default:
      return choice;
  }
}
`,
  });
  const exports: Record<string, unknown> = {};
  new Function(
    "exports",
    "__moyaTrace",
    transform(code, { transforms: ["typescript", "imports"] }).code,
  )(exports, execution);
  const run = exports.run as (choice: number, value: number) => number;
  expect(run(0, 9)).toBe(42);
  expect(run(1, 9)).toBe(1);
  const frames = execution.getRecording().frames;
  expect(frames).toHaveLength(2);
  expect(restoreTraceSnapshot(frames[0].variables)).toMatchObject({
    choice: 0,
    value: 42,
  });
  expect(restoreTraceSnapshot(frames[1].variables)).not.toHaveProperty("value");
  execution.dispose();
});

it("places explicit switch directives before statements and fallthrough", () => {
  const execution = createExecution();
  const { implementation } = load<(choice: number) => number>(
    `
export function run(choice: number) {
  let total = 0;
  switch (choice) {
    case 0:
      // @emit("trace", $registry.before)
      total++;
      // @emit("trace", $registry.after)
    case 1:
      // @emit("trace", $registry.next)
      total += 2;
      break;
    default:
      // @emit("trace", $registry.fallback)
      total = 9;
  }
  return total;
}
`,
    "run",
    execution,
  );
  expect(implementation(0)).toBe(3);
  expect(implementation(1)).toBe(2);
  expect(implementation(2)).toBe(9);
  const frames = execution.getRecording().frames;
  expect(frames.map((frame) => frame.event)).toEqual([
    "before",
    "after",
    "next",
    "next",
    "fallback",
  ]);
  expect(restoreTraceSnapshot(frames[1].variables)).toMatchObject({
    total: 1,
  });
  execution.dispose();
});
