import {
  ControllerPlaybackControls,
  createPlaybackController,
  usePlaybackController,
} from "../../../../../src/components/PlaybackControls/index.js";
import { useEffect, useMemo } from "react";
import {
  PreviewInteractive,
  PreviewInteractiveSource,
  PreviewInteractiveSourceFooter,
  PreviewInteractiveContent,
} from "../../../../../src/components/PreviewInteractive/index.js";
import { createTrace, operationIds, nums } from "./trace.js";
import "./Example.css";
import { annotatedFiles } from "./sources.js";
import {
  createSourceIndex,
  extractTaggedCommentBindings,
} from "../../../../../src/components/SourceBindings/index.js";
import { resolveTraceBindings } from "../../../../../src/components/ExecutionTrace/index.js";

const steps = createTrace(nums);

const source = extractTaggedCommentBindings(annotatedFiles, operationIds);
const sourceIndex = createSourceIndex(source.files, source.bindings);
const { files } = sourceIndex;
const resolvedSteps = resolveTraceBindings(
  steps,
  sourceIndex,
  (step) => step.operations,
);

export default function Example() {
  const controller = useMemo(
    () => createPlaybackController({ steps: resolvedSteps }),
    [],
  );
  const snapshot = usePlaybackController(controller);
  const step = snapshot.steps[snapshot.index];
  useEffect(() => () => controller.pause(), [controller]);
  const { state } = step;
  return (
    <PreviewInteractive
      title="Contains Duplicate"
      className="mf-duplicate-example"
      resizable={false}
      layout="split"
      description={
        <span className="mf-duplicate-tracing">
          Tracing: <code>nums = [{nums.join(", ")}]</code>
        </span>
      }
    >
      <PreviewInteractiveSource
        files={files}
        lineNumbers
        highlights={step.ranges}
      >
        <PreviewInteractiveSourceFooter>
          <ControllerPlaybackControls
            controller={controller}
            className="mf-duplicate-playback"
          />
        </PreviewInteractiveSourceFooter>
      </PreviewInteractiveSource>
      <PreviewInteractiveContent>
        <div className="mf-duplicate-state">
          <section className="mf-duplicate-card">
            <h4>Current operation</h4>
            <p>{state.operation}</p>
          </section>
          <output className="mf-duplicate-result">
            result{" "}
            <code>{state.result === null ? "—" : String(state.result)}</code>
          </output>
          <section className="mf-duplicate-card">
            <h4>nums</h4>
            <div className="mf-duplicate-array">
              {nums.map((num, index) => (
                <div key={index} className="mf-duplicate-cell">
                  <span className="mf-duplicate-pointer">
                    {index === state.index ? "num ↓" : ""}
                  </span>
                  <span
                    className={
                      index === state.index
                        ? "mf-duplicate-value mf-duplicate-value--active"
                        : "mf-duplicate-value"
                    }
                  >
                    {num}
                  </span>
                  <small>{index}</small>
                </div>
              ))}
            </div>
          </section>
          <section className="mf-duplicate-card">
            <h4>seen</h4>
            <div className="mf-duplicate-set">
              {state.seen.length ? (
                state.seen.map((num) => (
                  <span key={num} className="mf-duplicate-value">
                    {num}
                  </span>
                ))
              ) : (
                <span>Empty set</span>
              )}
            </div>
          </section>
        </div>
      </PreviewInteractiveContent>
    </PreviewInteractive>
  );
}
