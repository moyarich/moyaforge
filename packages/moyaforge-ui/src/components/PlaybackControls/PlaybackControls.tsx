import "./PlaybackControls.css";
import { useSyncExternalStore } from "react";
import { SkipBack, ChevronLeft, Play, Pause, ChevronRight, SkipForward } from "lucide-react";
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
      <div className="mf-playback-navigation" role="group" aria-label="Playback navigation">
        <button type="button" title="First step" aria-label="First step" disabled={!hasStep || index === 0} onClick={controller.reset}><SkipBack /></button>
        <button type="button" title="Previous step" aria-label="Previous step" disabled={!hasStep || index === 0} onClick={controller.previous}><ChevronLeft /></button>
        <button className="mf-playback-toggle" type="button" title={playing ? "Pause" : "Play"} aria-label={playing ? "Pause" : "Play"} disabled={steps.length < 2} onClick={playing ? controller.pause : controller.play}>{playing ? <Pause /> : <Play />}</button>
        <button type="button" title="Next step" aria-label="Next step" disabled={!hasStep || index === last} onClick={controller.next}><ChevronRight /></button>
        <button type="button" title="Last step" aria-label="Last step" disabled={!hasStep || index === last} onClick={() => controller.seek(last)}><SkipForward /></button>
      </div>
      <div className="mf-playback-position">
        <span role="status">{hasStep ? `${index + 1} / ${steps.length}` : "No steps"}</span>
        <input type="range" aria-label="Execution step" min={0} max={last} value={index} disabled={steps.length < 2} onChange={(event) => controller.seek(Number(event.currentTarget.value))} />
      </div>
      <div className="mf-playback-speeds" role="group" aria-label="Playback speed">
        {[0.5, 1, 2].map((rate) => (
          <button key={rate} type="button" aria-pressed={speed === rate} onClick={() => controller.setSpeed(rate)}>{rate}x</button>
        ))}
      </div>
    </div>
  );
}
