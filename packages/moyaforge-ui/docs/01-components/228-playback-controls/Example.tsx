import { useEffect, useMemo } from "react";
import {
  ControllerPlaybackControls,
  usePlaybackController,
  createPlaybackController,
} from "../../../src/components/PlaybackControls/index.js";

export default function Example() {
  const controller = useMemo(
    () =>
      createPlaybackController({
        steps: ["Ready", "Loading", "Processing", "Complete"],
      }),
    [],
  );
  const { steps, index } = usePlaybackController(controller);
  useEffect(() => () => controller.pause(), [controller]);
  return (
    <div>
      <p>
        <output>{steps[index]}</output>
      </p>
      <ControllerPlaybackControls controller={controller} />
    </div>
  );
}
