import "./PlaybackControls.css";
import { useSyncExternalStore } from "react";
import type { PreviewController } from "../PreviewInteractive/previewController.js";

export function usePreviewController<T>(controller: PreviewController<T>) {
  return useSyncExternalStore(controller.subscribe, controller.getSnapshot, controller.getSnapshot);
}

export function PlaybackControls<T>({ controller, className }: { controller: PreviewController<T>; className?: string }) {
  const { steps, index, playing, speed } = usePreviewController(controller);
  const last = Math.max(0, steps.length - 1);
  const hasStep = steps.length > 0;
  return (
          <div className={["mf-playback-controls", className].filter(Boolean).join(" ")}>
            <button type="button" disabled={!hasStep || index === 0} onClick={controller.reset}>Reset</button>
            <button type="button" disabled={!hasStep || index === 0} onClick={controller.previous}>Previous</button>
            <button type="button" disabled={steps.length < 2} onClick={playing ? controller.pause : controller.play}>{playing ? "Pause" : "Play"}</button>
            <button type="button" disabled={!hasStep || index === last} onClick={controller.next}>Next</button>
            <button type="button" disabled={!hasStep || index === last} onClick={() => controller.seek(last)}>Last</button>
            <span role="status">{hasStep ? `${index + 1} / ${steps.length}` : "No steps"}</span>
            <input type="range" aria-label="Execution step" min={0} max={last} value={index} disabled={steps.length < 2} onChange={(event) => controller.seek(Number(event.currentTarget.value))} />
            {[0.5, 1, 2].map((rate) => (
              <button key={rate} type="button" aria-pressed={speed === rate} onClick={() => controller.setSpeed(rate)}>{rate}x</button>
            ))}
          </div>
  );
}
