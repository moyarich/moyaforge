import { useEffect, useMemo } from "react";
import {
  PreviewInteractive,
  PreviewInteractiveSource,
  PreviewInteractiveContent,
  PreviewInteractiveControls,
} from "../../../../../src/components/PreviewInteractive/index.js";
import {
  ControllerPlaybackControls,
  createPlaybackController,
  usePlaybackController,
} from "../../../../../src/components/PlaybackControls/index.js";
import { operationIds, steps } from "./trace.js";
import "./Example.css";
import { annotatedFiles } from "./sources.js";
import {
  createSourceIndex,
  extractTaggedCommentBindings,
} from "../../../../../src/components/SourceBindings/index.js";
import { resolveTraceBindings } from "../../../../../src/components/ExecutionTrace/index.js";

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
  return (
    <PreviewInteractive
      title="Create a node"
      className="mf-linked-list-example"
      resizable={false}
    >
      <PreviewInteractiveControls>
        <ControllerPlaybackControls controller={controller} />
      </PreviewInteractiveControls>
      <PreviewInteractiveContent>
        <div className="mf-linked-list-stage">
          <span>ListNode</span>
          <div className="mf-linked-list-node">
            <div>
              <strong
                className={step.state === 0 ? "mf-linked-list-active" : ""}
              >
                red
              </strong>
              <small>value</small>
            </div>
            <div>
              <strong
                className={step.state === 1 ? "mf-linked-list-active" : ""}
              >
                {step.state === 1 ? "null" : ""}
              </strong>
              <small>next</small>
            </div>
          </div>
          <p>
            {step.state === 0
              ? "Use red to label the value stored in the first node."
              : "Initialize the next reference to null."}
          </p>
        </div>
      </PreviewInteractiveContent>
      <PreviewInteractiveSource files={files} highlights={step.ranges} />
    </PreviewInteractive>
  );
}
