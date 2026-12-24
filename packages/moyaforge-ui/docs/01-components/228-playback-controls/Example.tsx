import { useEffect, useMemo } from "react";
import { PlaybackControls, usePreviewController } from "../../../src/components/PlaybackControls/index.js";
import { createPreviewController } from "../../../src/components/PreviewInteractive/index.js";

export default function Example() {
  const controller = useMemo(() => createPreviewController({ steps: ["Ready", "Loading", "Processing", "Complete"] }), []);
  const { steps, index } = usePreviewController(controller);
  useEffect(() => () => controller.pause(), [controller]);
  return (
    <div>
      <p><output>{steps[index]}</output></p>
      <PlaybackControls controller={controller} />
    </div>
  );
}
