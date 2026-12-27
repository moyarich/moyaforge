import { useState } from "react";
import { parseExpression } from "@babel/parser";
import { createAstExpressionProvider, evaluateRegistryEntry, testRegistry, validateRegistry, type BindingContext, type RegistryTestCase } from "../../../../../src/components/ExecutionBindings/index.js";
import bubble from "../80-source-execution/bubble-sort.json";
import merge from "../80-source-execution/merge-sort.json";
import list from "../80-source-execution/circular-list.json";
import graph from "../80-source-execution/dijkstra.json";

const provider = createAstExpressionProvider<BindingContext>({ parse: parseExpression });
const presets = [
  { name: "Bubble Sort", registry: bubble, key: "compare", variables: { arr: [5, 2, 4, 1], j: 1 } },
  { name: "Recursive Merge Sort", registry: merge, key: "merge", variables: { arr: [2, 1], merged: [1] } },
  { name: "Circular Linked List", registry: list, key: "link", variables: { head: { value: 10, next: { value: 20 } }, value: 20 } },
  { name: "Dijkstra", registry: graph, key: "relax", variables: { graph: { A: [["B", 3]], B: [] }, dist: { A: 0, B: 3 }, visited: ["A"], current: "A", neighbor: "B" } },
];
const pretty = (value: unknown) => JSON.stringify(value, null, 2) ?? "undefined";

export default function Example() {
  const [selected, setSelected] = useState(0);
  const [registry, setRegistry] = useState(pretty(presets[0].registry));
  const [key, setKey] = useState(presets[0].key);
  const [context, setContext] = useState(pretty({ variables: presets[0].variables }));
  const [expected, setExpected] = useState("");
  let output: unknown;
  let error = "";
  let result: ReturnType<typeof testRegistry>[number] | undefined;
  try {
    const definition = JSON.parse(registry) as Record<string, unknown>;
    const diagnostics = validateRegistry(definition, { parseExpression: provider.validate });
    if (diagnostics.length) throw new Error(diagnostics.map(item => item.path + ': ' + item.message).join('\n'));
    const mock = JSON.parse(context) as BindingContext;
    output = evaluateRegistryEntry(definition, key, mock, provider);
    if (expected.trim()) {
      const fixture: RegistryTestCase = { name: key, registryKey: key, context: mock, expected: JSON.parse(expected) };
      result = testRegistry(definition, [fixture], provider)[0];
    }
  } catch (reason) { error = String(reason); }
  return <section>
    <label>Algorithm preset <select value={selected} onChange={event => {
      const index = Number(event.target.value), preset = presets[index];
      setSelected(index); setRegistry(pretty(preset.registry)); setKey(preset.key);
      setContext(pretty({ variables: preset.variables })); setExpected("");
    }}>{presets.map((preset, i) => <option key={preset.name} value={i}>{preset.name}</option>)}</select></label>
    <p><label>Registry entry <input value={key} onChange={event => setKey(event.target.value)} /></label></p>
    <p><label>Developer JSON registry<br /><textarea rows={14} cols={60} value={registry} onChange={event => setRegistry(event.target.value)} /></label></p>
    <p><label>Mock execution context<br /><textarea rows={10} cols={60} value={context} onChange={event => setContext(event.target.value)} /></label></p>
    <h3>Resolved payload</h3>
    {error ? <p role="alert">{error}</p> : <pre>{pretty(output)}</pre>}
    <h3>Expected output (optional)</h3>
    <textarea aria-label="Expected JSON output" rows={8} cols={60} value={expected} onChange={event => setExpected(event.target.value)} />
    <button type="button" disabled={!!error} onClick={() => setExpected(pretty(output))}>Use resolved output as expected</button>
    {result && <p role="status">{result.passed ? "Test passed" : "Test failed: output differs from expected"}</p>}
  </section>;
}
