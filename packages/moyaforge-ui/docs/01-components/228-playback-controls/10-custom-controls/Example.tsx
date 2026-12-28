import { useEffect, useMemo } from "react";
import {
  usePlaybackController,
  createPlaybackController,
} from "../../../../src/components/PlaybackControls/index.js";

export default function Example() {
  const controller = useMemo(
    () => createPlaybackController({ steps: [0, 25, 50, 75, 100] }),
    [],
  );
  const { steps, index, playing, speed } = usePlaybackController(controller);
  useEffect(() => () => controller.pause(), [controller]);
  return (
    <div>
      <p>
        <progress value={steps[index]} max={100} />{" "}
        <output>{steps[index]}%</output>
      </p>
      <button
        type="button"
        onClick={playing ? controller.pause : controller.play}
      >
        {playing ? "Pause" : "Run"}
      </button>
      <button type="button" onClick={controller.reset}>
        Reset
      </button>
      <label>
        {" "}
        Speed{" "}
        <select
          value={speed}
          onChange={(event) =>
            controller.setSpeed(Number(event.currentTarget.value))
          }
        >
          <option value={0.5}>Slow</option>
          <option value={1}>Normal</option>
          <option value={2}>Fast</option>
        </select>
      </label>
    </div>
  );
}
