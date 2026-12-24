import { useEffect, useMemo } from "react";
import { ControllerPlaybackControls, usePreviewController, createPreviewController } from "../../../src/components/PlaybackControls/index.js";

export default function Example() {
  const controller = useMemo(() => createPreviewController({ steps: ["Ready", "Loading", "Processing", "Complete"] }), []);
  const { steps, index } = usePreviewController(controller);
  useEffect(() => () => controller.pause(), [controller]);
  return (
    <div>
      <p><output>{steps[index]}</output></p>
      <ControllerPlaybackControls controller={controller} />
    </div>
  );
}
