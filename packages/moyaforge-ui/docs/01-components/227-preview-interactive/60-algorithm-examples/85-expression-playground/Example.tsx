import { parseExpression } from "@babel/parser";
import {
  createAstExpressionProvider,
  type BindingContext,
} from "../../../../../src/components/ExecutionBindings/index.js";
import {
  ExpressionPlayground,
  type ExpressionPlaygroundProps,
} from "../../../../../src/components/ExpressionPlayground/index.js";
import "../../../../../src/components/ExpressionPlayground/styles.css";
import "./styles.css";
import bubble from "../80-source-execution/bubble-sort.json";
import merge from "../80-source-execution/merge-sort.json";
import list from "../80-source-execution/circular-list.json";
import graph from "../80-source-execution/dijkstra.json";

const provider = createAstExpressionProvider<BindingContext>({
  parse: parseExpression,
});
const head: { value: number; next?: unknown } = { value: 10 };
head.next = { value: 20, next: head };
const presets: ExpressionPlaygroundProps["presets"] = [
  {
    name: "Bubble Sort",
    registry: bubble,
    key: "compare",
    variables: { arr: [5, 2, 4, 1], j: 1 },
  },
  {
    name: "Recursive Merge Sort",
    registry: merge,
    key: "merge",
    variables: { arr: [2, 1], merged: [1] },
  },
  {
    name: "Circular Linked List",
    snapshotMode: true,
    registry: list,
    key: "link",
    variables: { head, value: 20 },
  },
  {
    name: "Dijkstra",
    snapshotMode: true,
    registry: graph,
    key: "relax",
    variables: {
      graph: new Map<string, unknown>([
        ["A", [["B", 3]]],
        ["B", []],
      ]),
      dist: new Map([
        ["A", 0],
        ["B", 3],
      ]),
      visited: new Set(["A"]),
      current: "A",
      neighbor: "B",
    },
  },
];

function Preview({ payload }: { payload: unknown }) {
  if (!payload || typeof payload !== "object") return null;
  const data = payload as Record<string, unknown>;
  if (Array.isArray(data.values))
    return (
      <div className="mf-fixture-array">
        {data.values.map((value, index) => (
          <span
            key={index}
            className={
              index === data.active
                ? "mf-fixture-cell mf-fixture-cell-active"
                : "mf-fixture-cell"
            }
          >
            {String(value)}
          </span>
        ))}
      </div>
    );
  if (data.head && typeof data.head === "object") {
    const seen = new Set<object>();
    const values: unknown[] = [];
    let cursor: unknown = data.head;
    while (
      cursor &&
      typeof cursor === "object" &&
      !seen.has(cursor) &&
      values.length < 100
    ) {
      seen.add(cursor);
      const item = cursor as Record<string, unknown>;
      values.push(item.value);
      cursor = item.next;
    }
    return (
      <div className="mf-fixture-array">
        {values.map((value, index) => (
          <span
            key={index}
            className={
              value === data.activeValue
                ? "mf-fixture-cell mf-fixture-cell-active"
                : "mf-fixture-cell"
            }
          >
            {String(value)} →
          </span>
        ))}
        {cursor && typeof cursor === "object" && seen.has(cursor) ? "↻" : null}
      </div>
    );
  }
  if (data.distances instanceof Map)
    return (
      <table>
        <thead>
          <tr>
            <th>Vertex</th>
            <th>Distance</th>
          </tr>
        </thead>
        <tbody>
          {[...data.distances].map(([vertex, distance], index) => (
            <tr
              key={index}
              className={
                vertex === data.neighbor || vertex === data.current
                  ? "mf-fixture-cell-active"
                  : undefined
              }
            >
              <td>{String(vertex)}</td>
              <td>{String(distance)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    );
  return null;
}
export default function Example() {
  return (
    <ExpressionPlayground
      presets={presets}
      provider={provider}
      renderPreview={(payload) => <Preview payload={payload} />}
    />
  );
}
