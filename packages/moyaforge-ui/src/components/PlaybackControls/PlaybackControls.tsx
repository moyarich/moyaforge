import "./PlaybackControls.css";
import {
  useId,
  useState,
  useSyncExternalStore,
  type CSSProperties,
} from "react";
import {
  ChevronDown,
  SkipBack,
  ChevronLeft,
  Play,
  Pause,
  ChevronRight,
  SkipForward,
} from "lucide-react";
import type { PlaybackController } from "./playbackController.js";

export function usePlaybackController<T>(controller: PlaybackController<T>) {
  return useSyncExternalStore(
    controller.subscribe,
    controller.getSnapshot,
    controller.getSnapshot,
  );
}

export interface PlaybackControlsProps {
  stepCount: number;
  index: number;
  playing: boolean;
  speed: number;
  onSeek: (index: number) => void;
  onPlayingChange: (playing: boolean) => void;
  onSpeedChange: (speed: number) => void;
  /** Preset rates for buttons and select mode. */
  speedOptions?: readonly number[];
  /** Increment for the speed slider and number input. Defaults to 0.05. */
  speedStep?: number;
  speedControl?: "buttons" | "select" | "slider" | "none";
  showBoundaryButtons?: boolean;
  showPosition?: boolean;
  showSeek?: boolean;
  playFirst?: boolean;
  className?: string;
  style?: CSSProperties;
}

export function PlaybackControls({
  stepCount,
  index,
  playing,
  speed,
  onSeek,
  onPlayingChange,
  onSpeedChange,
  speedControl = "buttons",
  speedOptions = [0.5, 1, 2],
  speedStep = 0.05,
  showBoundaryButtons = true,
  showPosition = true,
  showSeek = true,
  playFirst = false,
  className,
  style,
}: PlaybackControlsProps) {
  const speedId = useId();
  const last = Math.max(0, stepCount - 1);
  const hasStep = stepCount > 0;
  const [draftSpeed, setDraftSpeed] = useState<string>();
  const speedRange = { min: 0.1, max: 3, step: speedStep };
  return (
    <div
      className={[
        "mf-playback-controls",
        playFirst && "mf-playback-controls--play-first",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      style={style}
    >
      <div
        className="mf-playback-navigation"
        role="group"
        aria-label="Playback navigation"
      >
        {showBoundaryButtons && (
          <button
            type="button"
            title="First step"
            aria-label="First step"
            disabled={!hasStep || index === 0}
            onClick={() => onSeek(0)}
          >
            <SkipBack />
          </button>
        )}
        <button
          type="button"
          title="Previous step"
          aria-label="Previous step"
          disabled={!hasStep || index === 0}
          onClick={() => onSeek(index - 1)}
        >
          <ChevronLeft />
        </button>
        <button
          className="mf-playback-toggle"
          type="button"
          title={playing ? "Pause" : "Play"}
          aria-label={playing ? "Pause" : "Play"}
          disabled={stepCount < 2}
          onClick={() => onPlayingChange(!playing)}
        >
          {playing ? <Pause /> : <Play />}
        </button>
        <button
          type="button"
          title="Next step"
          aria-label="Next step"
          disabled={!hasStep || index === last}
          onClick={() => onSeek(index + 1)}
        >
          <ChevronRight />
        </button>
        {showBoundaryButtons && (
          <button
            type="button"
            title="Last step"
            aria-label="Last step"
            disabled={!hasStep || index === last}
            onClick={() => onSeek(last)}
          >
            <SkipForward />
          </button>
        )}
      </div>
      <div className="mf-playback-position">
        {showPosition && (
          <span role="status">
            {hasStep ? `${index + 1} / ${stepCount}` : "No steps"}
          </span>
        )}
        {showSeek && (
          <input
            type="range"
            aria-label="Execution step"
            min={0}
            max={last}
            value={index}
            disabled={stepCount < 2}
            onChange={(event) => onSeek(Number(event.currentTarget.value))}
          />
        )}
      </div>
      {speedControl === "buttons" && (
        <div
          className="mf-playback-speeds"
          role="group"
          aria-label="Playback speed"
        >
          {speedOptions.map((rate) => (
            <button
              key={rate}
              type="button"
              aria-pressed={speed === rate}
              onClick={() => onSpeedChange(rate)}
            >
              {rate}x
            </button>
          ))}
        </div>
      )}
      {speedControl === "select" && (
        <select
          className="mf-playback-speed-select"
          aria-label="Playback speed"
          value={speed}
          onChange={(event) => onSpeedChange(Number(event.currentTarget.value))}
        >
          {speedOptions.map((rate) => (
            <option key={rate} value={rate}>
              {rate}x
            </option>
          ))}
        </select>
      )}
      {speedControl === "slider" && (
        <>
          <button
            type="button"
            className="mf-playback-speed-trigger"
            popoverTarget={speedId}
            title="Playback speed"
            aria-label={`Playback speed, ${speed}×`}
          >
            {speed}× <ChevronDown size={13} aria-hidden="true" />
          </button>
          <div id={speedId} popover="auto" className="mf-playback-speed-slider">
            <label>
              Speed
              <input
                type="range"
                aria-label="Playback speed"
                aria-valuetext={`${speed}×`}
                {...speedRange}
                value={speed}
                onChange={(event) =>
                  onSpeedChange(event.currentTarget.valueAsNumber)
                }
              />
            </label>
            <input
              type="number"
              inputMode="decimal"
              aria-label="Exact playback speed"
              {...speedRange}
              value={draftSpeed ?? speed}
              onChange={(event) => {
                const input = event.currentTarget;
                setDraftSpeed(input.value);
                if (
                  input.validity.valid &&
                  Number.isFinite(input.valueAsNumber)
                ) {
                  onSpeedChange(input.valueAsNumber);
                }
              }}
              onBlur={() => setDraftSpeed(undefined)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  event.currentTarget.blur();
                }
              }}
            />
          </div>
        </>
      )}
    </div>
  );
}

/** Optional adapter for the bundled sequence controller. */
export function ControllerPlaybackControls<T>({
  controller,
  ...props
}: Omit<
  PlaybackControlsProps,
  | "stepCount"
  | "index"
  | "playing"
  | "speed"
  | "onSeek"
  | "onPlayingChange"
  | "onSpeedChange"
> & { controller: PlaybackController<T> }) {
  const { steps, index, playing, speed } = usePlaybackController(controller);
  return (
    <PlaybackControls
      {...props}
      stepCount={steps.length}
      index={index}
      playing={playing}
      speed={speed}
      onSeek={controller.seek}
      onPlayingChange={(next) =>
        next ? controller.play() : controller.pause()
      }
      onSpeedChange={controller.setSpeed}
    />
  );
}
