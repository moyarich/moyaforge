import { useState } from "react";
import { parseExpression } from "@babel/parser";
import { createAstExpressionProvider, evaluateRegistryEntry, testRegistry, validateRegistry, createTraceSerializer, restoreTraceSnapshot, type SerializedSnapshot, type BindingContext, type RegistryTestCase } from "../../../../../src/components/ExecutionBindings/index.js";
import bubble from "../80-source-execution/bubble-sort.json";
import merge from "../80-source-execution/merge-sort.json";
import list from "../80-source-execution/circular-list.json";
import graph from "../80-source-execution/dijkstra.json";

const provider = createAstExpressionProvider<BindingContext>({ parse: parseExpression });
const head: { value: number; next?: unknown } = { value: 10 };
head.next = { value: 20, next: head };
const presets = [
  { name: "Bubble Sort", registry: bubble, key: "compare", variables: { arr: [5, 2, 4, 1], j: 1 } },
  { name: "Recursive Merge Sort", registry: merge, key: "merge", variables: { arr: [2, 1], merged: [1] } },
  { name: "Circular Linked List", registry: list, key: "link", variables: { head, value: 20 } },
  { name: "Dijkstra", registry: graph, key: "relax", variables: { graph: new Map<string, unknown>([["A", [["B", 3]]], ["B", []]]), dist: new Map([["A", 0], ["B", 3]]), visited: new Set(["A"]), current: "A", neighbor: "B" } },
];
const pretty = (value: unknown) => JSON.stringify(value, null, 2) ?? "undefined";

const snapshotText = (value: unknown) => pretty(createTraceSerializer().capture(value));
export default function Example() {
  const [selected, setSelected] = useState(0);
  const [registry, setRegistry] = useState(pretty(presets[0].registry));
  const [key, setKey] = useState(presets[0].key);
  const [context, setContext] = useState(pretty({ variables: presets[0].variables }));
  const [snapshotMode, setSnapshotMode] = useState(false);
  const [expected, setExpected] = useState("");
  let output: unknown;
  let error = "";
  let result: ReturnType<typeof testRegistry>[number] | undefined;
  try {
    const definition = JSON.parse(registry) as Record<string, unknown>;
    const diagnostics = validateRegistry(definition, { parseExpression: provider.validate });
    if (diagnostics.length) throw new Error(diagnostics.map(item => item.path + ': ' + item.message).join('\n'));
    const mock = (snapshotMode ? restoreTraceSnapshot(JSON.parse(context) as SerializedSnapshot) : JSON.parse(context)) as BindingContext;
    output = evaluateRegistryEntry(definition, key, mock, provider);
    if (expected.trim()) {
      const fixture: RegistryTestCase = { name: key, registryKey: key, context: mock, expected: snapshotMode ? restoreTraceSnapshot(JSON.parse(expected) as SerializedSnapshot) : JSON.parse(expected) };
      result = testRegistry(definition, [fixture], provider)[0];
    }
  } catch (reason) { error = String(reason); }
  return <section>
    <label>Algorithm preset <select value={selected} onChange={event => {
      const index = Number(event.target.value), preset = presets[index];
      setSelected(index); setRegistry(pretty(preset.registry)); setKey(preset.key);
      const useSnapshot = index >= 2;
      setSnapshotMode(useSnapshot);
      setContext(useSnapshot ? snapshotText({ variables: preset.variables }) : pretty({ variables: preset.variables })); setExpected("");
    }}>{presets.map((preset, i) => <option key={preset.name} value={i}>{preset.name}</option>)}</select></label>
    <p><label>Registry entry <input value={key} onChange={event => setKey(event.target.value)} /></label></p>
    <p><label>Developer JSON registry<br /><textarea rows={14} cols={60} value={registry} onChange={event => setRegistry(event.target.value)} /></label></p>
    <p><label><input type="checkbox" checked={snapshotMode} onChange={event => { const enabled = event.target.checked; setSnapshotMode(enabled); setContext(enabled ? snapshotText({ variables: presets[selected].variables }) : pretty({ variables: {} })); setExpected(""); }} /> Serialized graph fixture</label></p>
    <p><label>Mock execution context<br /><textarea rows={10} cols={60} value={context} onChange={event => setContext(event.target.value)} /></label></p>
    <h3>Resolved payload</h3>
    {error ? <p role="alert">{error}</p> : <pre>{snapshotMode ? snapshotText(output) : pretty(output)}</pre>}
    <h3>Expected output (optional)</h3>
    <textarea aria-label="Expected JSON output" rows={8} cols={60} value={expected} onChange={event => setExpected(event.target.value)} />
    <button type="button" disabled={!!error} onClick={() => setExpected(snapshotMode ? snapshotText(output) : pretty(output))}>Use resolved output as expected</button>
    {result && <p role="status">{result.passed ? "Test passed" : "Test failed: output differs from expected"}</p>}
  </section>;
}
