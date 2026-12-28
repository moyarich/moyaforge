import { useEffect, useMemo, useState } from "react";
import {
  PreviewInteractive,
  PreviewInteractiveSource,
  PreviewInteractiveHeader,
  PreviewInteractiveFooter,
  PreviewInteractiveContent,
} from "../../../../../src/components/PreviewInteractive/index.js";
import {
  ControllerPlaybackControls,
  createPlaybackController,
  usePlaybackController,
} from "../../../../../src/components/PlaybackControls/index.js";
import {
  createSourceIndex,
  extractTaggedCommentBindings,
} from "../../../../../src/components/SourceBindings/index.js";
import { resolveTraceBindings } from "../../../../../src/components/ExecutionTrace/index.js";
import { cases, createTrace, operationIds, type TestCase } from "./trace.js";
import { annotatedFiles } from "./sources.js";
import "./Example.css";

const source = extractTaggedCommentBindings(annotatedFiles, operationIds);
const index = createSourceIndex(source.files, source.bindings);

function TestRun({
  test,
  selected,
  onSelect,
}: {
  test: TestCase;
  selected: number;
  onSelect: (index: number) => void;
}) {
  const controller = useMemo(
    () =>
      createPlaybackController({
        steps: resolveTraceBindings(
          createTrace(test),
          index,
          (frame) => frame.operations,
        ),
      }),
    [test],
  );
  const snapshot = usePlaybackController(controller);
  const step = snapshot.steps[snapshot.index];
  const state = step.state;
  useEffect(() => () => controller.pause(), [controller]);
  const complete = snapshot.index === snapshot.steps.length - 1;
  const passed =
    JSON.stringify(state.outputs) === JSON.stringify(test.expected);
  return (
    <PreviewInteractive
      title="Dynamic Array"
      layout="split-vertical"
      verticalSourceSize={25}
      resizable={false}
    >
      <PreviewInteractiveHeader placement="top" resizable toggleable>
        <div className="mf-dynamic-array-toolbar">
          <label className="mf-dynamic-array-field">
            Test case
            <select
              value={selected}
              onChange={(event) => onSelect(Number(event.target.value))}
            >
              {cases.map((item, i) => (
                <option key={item.name} value={i}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <ControllerPlaybackControls
            controller={controller}
            speedControl="slider"
          />
          <span className="mf-dynamic-array-progress">
            {state.outputs.length} / {test.commands.length} operations
          </span>
        </div>
      </PreviewInteractiveHeader>
      <PreviewInteractiveSource
        files={index.files}
        highlights={step.ranges}
        scrollToLine
        lineNumbers
      />
      <PreviewInteractiveContent>
        <div className="mf-dynamic-array">
          <section className="mf-dynamic-array-operation">
            <small>Current operation</small>
            <strong>
              {state.commandIndex < 0
                ? "constructor(" + test.capacity + ")"
                : test.commands[state.commandIndex]?.[0] +
                  "(" +
                  test.commands[state.commandIndex]?.slice(1).join(", ") +
                  ")"}
            </strong>
            <p aria-live="polite">{state.message}</p>
          </section>
          <div className="mf-dynamic-array-stats">
            <div>
              <small>Size</small>
              <strong>{state.values.length}</strong>
            </div>
            <div>
              <small>Capacity</small>
              <strong>{state.capacity}</strong>
            </div>
            <div>
              <small>Free slots</small>
              <strong>{state.capacity - state.values.length}</strong>
            </div>
          </div>
          <progress
            className="mf-dynamic-array-utilization"
            aria-label="Array utilization"
            value={state.values.length}
            max={state.capacity}
          />
          <ArrayCells
            label="Backing array"
            values={Array.from(
              { length: state.capacity },
              (_, i) => state.values[i] ?? null,
            )}
            active={state.active}
          />
          {state.pending && (
            <ArrayCells
              label="New backing array"
              values={state.pending}
              active={state.active}
            />
          )}
          <div className="mf-dynamic-array-legend">
            <span>■ Occupied</span>
            <span>□ Available</span>
            <span>Active cell is outlined</span>
          </div>
          <section className="mf-dynamic-array-results">
            <h4>Test results</h4>
            <div className="mf-dynamic-array-table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Operation</th>
                    <th>Expected</th>
                    <th>Actual</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {test.commands.map((command, i) => {
                    const done = i < state.outputs.length;
                    const matches =
                      done && state.outputs[i] === test.expected[i];
                    return (
                      <tr
                        key={i}
                        className={
                          i === state.commandIndex
                            ? "mf-dynamic-array-current"
                            : undefined
                        }
                      >
                        <td>
                          <code>
                            {command[0]}({command.slice(1).join(", ")})
                          </code>
                        </td>
                        <td>{String(test.expected[i])}</td>
                        <td>{done ? String(state.outputs[i]) : "—"}</td>
                        <td>
                          <span
                            className={
                              done
                                ? matches
                                  ? "mf-dynamic-array-pass"
                                  : "mf-dynamic-array-fail"
                                : "mf-dynamic-array-muted"
                            }
                          >
                            {done ? (matches ? "Pass" : "Fail") : "Pending"}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </PreviewInteractiveContent>
      <PreviewInteractiveFooter>
        <div className="mf-dynamic-array-toolbar">
          <output
            className={
              complete
                ? passed
                  ? "mf-dynamic-array-pass"
                  : "mf-dynamic-array-fail"
                : "mf-dynamic-array-muted"
            }
          >
            {complete
              ? passed
                ? "All tests passed"
                : "Test failed"
              : "Test in progress"}
          </output>
        </div>
      </PreviewInteractiveFooter>
    </PreviewInteractive>
  );
}

function ArrayCells({
  label,
  values,
  active,
}: {
  label: string;
  values: readonly (number | null)[];
  active: number;
}) {
  return (
    <section className="mf-dynamic-array-buffer" aria-label={label}>
      <h4>
        {label} <small>{values.length} slots</small>
      </h4>
      <div className="mf-dynamic-array-cells">
        {values.map((value, i) => (
          <div key={i}>
            <strong
              className={[
                "mf-dynamic-array-cell",
                value === null
                  ? "mf-dynamic-array-empty"
                  : "mf-dynamic-array-filled",
                i === active ? "mf-dynamic-array-active" : "",
              ]
                .filter(Boolean)
                .join(" ")}
            >
              {value ?? "—"}
            </strong>
            <small>{i}</small>
          </div>
        ))}
      </div>
    </section>
  );
}

export default function Example() {
  const [selected, setSelected] = useState(0);
  return (
    <div className="mf-dynamic-array-example">
      <TestRun
        test={cases[selected]!}
        selected={selected}
        onSelect={setSelected}
      />
    </div>
  );
}
