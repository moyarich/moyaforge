import { parseExpression } from "@babel/parser";
import { createAstExpressionProvider, type BindingContext } from "../../../../../src/components/ExecutionBindings/index.js";
import { ExpressionPlayground, type ExpressionPlaygroundProps } from "../../../../../src/components/ExpressionPlayground/index.js";
import bubble from "../80-source-execution/bubble-sort.json";
import merge from "../80-source-execution/merge-sort.json";
import list from "../80-source-execution/circular-list.json";
import graph from "../80-source-execution/dijkstra.json";

const provider = createAstExpressionProvider<BindingContext>({ parse: parseExpression });
const head: { value: number; next?: unknown } = { value: 10 };
head.next = { value: 20, next: head };
const presets: ExpressionPlaygroundProps['presets'] = [
  { name: "Bubble Sort", registry: bubble, key: "compare", variables: { arr: [5, 2, 4, 1], j: 1 } },
  { name: "Recursive Merge Sort", registry: merge, key: "merge", variables: { arr: [2, 1], merged: [1] } },
  { name: "Circular Linked List", snapshotMode: true, registry: list, key: "link", variables: { head, value: 20 } },
  { name: "Dijkstra", snapshotMode: true, registry: graph, key: "relax", variables: { graph: new Map<string, unknown>([["A", [["B", 3]]], ["B", []]]), dist: new Map([["A", 0], ["B", 3]]), visited: new Set(["A"]), current: "A", neighbor: "B" } },
];

export default function Example() {
  return <ExpressionPlayground presets={presets} provider={provider} />;
}
