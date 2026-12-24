import { useEffect, useMemo } from "react";
import { ControllerPlaybackControls, usePreviewController } from "../../../../src/components/PlaybackControls/index.js";
import { createPreviewController } from "../../../../src/components/PreviewInteractive/index.js";
import "./Example.css";

export default function Example() {
  const controller = useMemo(() => createPreviewController({ steps: [1, 2, 3, 4] }), []);
  const { steps, index } = usePreviewController(controller);
  useEffect(() => () => controller.pause(), [controller]);
  return (
    <div>
      <p><output>Frame {steps[index]}</output></p>
      <ControllerPlaybackControls controller={controller} className="playback-example-rounded" />
    </div>
  );
}
