import {
  ControllerPlaybackControls,
  createPlaybackController,
  usePlaybackController,
} from "../../../../src/components/PlaybackControls/index.js";
import { useEffect, useMemo } from "react";
import {
  PreviewInteractive,
  PreviewInteractiveSource,
  PreviewInteractiveSourceFooter,
  PreviewInteractiveContent,
} from "../../../../src/components/PreviewInteractive/index.js";

const files = { "sum.ts": "let sum = 0;\nsum += 2;\nsum += 3;" };
const steps = [0, 2, 5].map((state, index) => ({
  state,
  highlights: [{ file: "sum.ts", startLine: index + 1, endLine: index + 1 }],
}));

export default function Example() {
  const controller = useMemo(() => createPlaybackController({ steps }), []);
  const snapshot = usePlaybackController(controller);
  const step = snapshot.steps[snapshot.index];
  useEffect(() => () => controller.pause(), [controller]);
  return (
    <PreviewInteractive title="Running sum" layout="split">
      <PreviewInteractiveSource
        files={files}
        lineNumbers
        highlights={step.highlights}
      >
        <PreviewInteractiveSourceFooter>
          <ControllerPlaybackControls controller={controller} />
        </PreviewInteractiveSourceFooter>
      </PreviewInteractiveSource>
      <PreviewInteractiveContent>
        <output>Sum: {step.state}</output>
      </PreviewInteractiveContent>
    </PreviewInteractive>
  );
}
