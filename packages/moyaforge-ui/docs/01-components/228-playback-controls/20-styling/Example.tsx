import { useEffect, useMemo } from "react";
import {
  ControllerPlaybackControls,
  usePlaybackController,
  createPlaybackController,
} from "../../../../src/components/PlaybackControls/index.js";
import "./Example.css";

export default function Example() {
  const controller = useMemo(
    () => createPlaybackController({ steps: [1, 2, 3, 4] }),
    [],
  );
  const { steps, index } = usePlaybackController(controller);
  useEffect(() => () => controller.pause(), [controller]);
  return (
    <div>
      <p>
        <output>Frame {steps[index]}</output>
      </p>
      <ControllerPlaybackControls
        controller={controller}
        className="playback-example-rounded"
      />
    </div>
  );
}
