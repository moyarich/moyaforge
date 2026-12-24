import { useEffect, useMemo, useState } from "react";
import { PreviewInteractive, PreviewInteractiveSource, PreviewInteractiveSourceFooter, PreviewInteractiveContent } from "../../../../../src/components/PreviewInteractive/index.js";
import { ControllerPlaybackControls, createPlaybackController, usePlaybackController } from "../../../../../src/components/PlaybackControls/index.js";
import { createSourceIndex, extractTaggedCommentBindings } from "../../../../../src/components/SourceBindings/index.js";
import { resolveTraceBindings } from "../../../../../src/components/ExecutionTrace/index.js";
import { cases, createTrace, operationIds, type TestCase } from "./trace.js";
import { annotatedFiles } from "./sources.js";
import "./Example.css";

const source = extractTaggedCommentBindings(annotatedFiles, operationIds);
const index = createSourceIndex(source.files, source.bindings);

function TestRun({ test }: { test: TestCase }) {
  const controller = useMemo(() => createPlaybackController({ steps: resolveTraceBindings(createTrace(test), index, frame => frame.operations) }), [test]);
  const snapshot = usePlaybackController(controller);
  const step = snapshot.steps[snapshot.index];
  const state = step.state;
  useEffect(() => () => controller.pause(), [controller]);
  const complete = snapshot.index === snapshot.steps.length - 1;
  const passed = JSON.stringify(state.outputs) === JSON.stringify(test.expected);
  return <PreviewInteractive title="Dynamic Array" layout="split" resizable={false}>
    <PreviewInteractiveSource files={index.files} highlights={step.ranges} lineNumbers>
      <PreviewInteractiveSourceFooter><ControllerPlaybackControls controller={controller} /></PreviewInteractiveSourceFooter>
    </PreviewInteractiveSource>
    <PreviewInteractiveContent>
      <div className="mf-dynamic-array">
        <p aria-live="polite">{state.message}</p>
        <div className="mf-dynamic-array-stats"><span>Size: <strong>{state.values.length}</strong></span><span>Capacity: <strong>{state.capacity}</strong></span></div>
        <div className="mf-dynamic-array-cells">{Array.from({ length: state.capacity }, (_, i) => <div key={i}><strong className={i === state.active ? "mf-dynamic-array-active" : ""}>{state.values[i] ?? "—"}</strong><small>{i}</small></div>)}</div>
        {state.pending && <section><h4>New backing array</h4><div className="mf-dynamic-array-cells">{state.pending.map((value, i) => <div key={i}><strong className={i === state.active ? "mf-dynamic-array-active" : ""}>{value ?? "—"}</strong><small>{i}</small></div>)}</div></section>}
        <table><thead><tr><th>Operation</th><th>Expected</th><th>Actual</th></tr></thead><tbody>{test.commands.map((command, i) => <tr key={i} className={i === state.commandIndex ? "mf-dynamic-array-current" : ""}><td><code>{command[0]}({command.slice(1).join(", ")})</code></td><td>{String(test.expected[i])}</td><td>{i < state.outputs.length ? String(state.outputs[i]) : "—"}</td></tr>)}</tbody></table>
        <output>{complete ? passed ? "All test outputs match" : "Test failed" : "Test in progress"}</output>
      </div>
    </PreviewInteractiveContent>
  </PreviewInteractive>;
}

export default function Example() {
  const [selected, setSelected] = useState(0);
  return <div className="mf-dynamic-array-example"><label>Test case <select value={selected} onChange={event => setSelected(Number(event.target.value))}>{cases.map((test, i) => <option key={test.name} value={i}>{test.name}</option>)}</select></label><TestRun key={selected} test={cases[selected]!} /></div>;
}
