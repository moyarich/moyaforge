import "./PlaybackControls.css";
import { useSyncExternalStore, type CSSProperties } from "react";
import { SkipBack, ChevronLeft, Play, Pause, ChevronRight, SkipForward } from "lucide-react";
import type { PreviewController } from "../PreviewInteractive/previewController.js";

export function usePreviewController<T>(controller: PreviewController<T>) {
  return useSyncExternalStore(controller.subscribe, controller.getSnapshot, controller.getSnapshot);
}

export interface PlaybackControlsProps {
  stepCount: number;
  index: number;
  playing: boolean;
  speed: number;
  onSeek: (index: number) => void;
  onPlayingChange: (playing: boolean) => void;
  onSpeedChange: (speed: number) => void;
  speedOptions?: readonly number[];
  speedControl?: "buttons" | "select" | "none";
  showBoundaryButtons?: boolean;
  showPosition?: boolean;
  showSeek?: boolean;
  playFirst?: boolean;
  className?: string;
  style?: CSSProperties;
}

export function PlaybackControls({
  stepCount, index, playing, speed, onSeek, onPlayingChange, onSpeedChange,
  speedOptions = [0.5, 1, 2], speedControl = "buttons",
  showBoundaryButtons = true, showPosition = true, showSeek = true,
  playFirst = false, className, style,
}: PlaybackControlsProps) {
  const last = Math.max(0, stepCount - 1);
  const hasStep = stepCount > 0;
  return (
    <div className={["mf-playback-controls", playFirst && "mf-playback-controls--play-first", className].filter(Boolean).join(" ")} style={style}>
      <div className="mf-playback-navigation" role="group" aria-label="Playback navigation">
        {showBoundaryButtons && <button type="button" title="First step" aria-label="First step" disabled={!hasStep || index === 0} onClick={() => onSeek(0)}><SkipBack /></button>}
        <button type="button" title="Previous step" aria-label="Previous step" disabled={!hasStep || index === 0} onClick={() => onSeek(index - 1)}><ChevronLeft /></button>
        <button className="mf-playback-toggle" type="button" title={playing ? "Pause" : "Play"} aria-label={playing ? "Pause" : "Play"} disabled={stepCount < 2} onClick={() => onPlayingChange(!playing)}>{playing ? <Pause /> : <Play />}</button>
        <button type="button" title="Next step" aria-label="Next step" disabled={!hasStep || index === last} onClick={() => onSeek(index + 1)}><ChevronRight /></button>
        {showBoundaryButtons && <button type="button" title="Last step" aria-label="Last step" disabled={!hasStep || index === last} onClick={() => onSeek(last)}><SkipForward /></button>}
      </div>
      <div className="mf-playback-position">
        {showPosition && <span role="status">{hasStep ? `${index + 1} / ${stepCount}` : "No steps"}</span>}
        {showSeek && <input type="range" aria-label="Execution step" min={0} max={last} value={index} disabled={stepCount < 2} onChange={(event) => controller.seek(Number(event.currentTarget.value))} />}
      </div>
      {speedControl === "buttons" && <div className="mf-playback-speeds" role="group" aria-label="Playback speed">
        {speedOptions.map((rate) => (
          <button key={rate} type="button" aria-pressed={speed === rate} onClick={() => onSpeedChange(rate)}>{rate}x</button>
        ))}
      </div>}
      {speedControl === "select" && <select className="mf-playback-speed-select" aria-label="Playback speed" value={speed} onChange={(event) => onSpeedChange(Number(event.currentTarget.value))}>{speedOptions.map((rate) => <option key={rate} value={rate}>{rate}x</option>)}</select>}
    </div>
  );
}

/** Optional adapter for the bundled sequence controller. */
export function ControllerPlaybackControls<T>({ controller, ...props }: Omit<PlaybackControlsProps, "stepCount" | "index" | "playing" | "speed" | "onSeek" | "onPlayingChange" | "onSpeedChange"> & { controller: PreviewController<T> }) {
  const { steps, index, playing, speed } = usePreviewController(controller);
  return <PlaybackControls {...props} stepCount={steps.length} index={index} playing={playing} speed={speed} onSeek={controller.seek} onPlayingChange={(next) => next ? controller.play() : controller.pause()} onSpeedChange={controller.setSpeed} />;
}
