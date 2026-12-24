import { useEffect, useState } from "react";
import type { PreviewPlaybackProps } from "./previewPlaybackTypes.js";
import { PreviewInteractiveLayout, type PreviewInteractiveProps } from "./PreviewInteractive.js";

export function PreviewPlayback<T>({ steps, stepIndex, onStepChange, renderStep, intervalMs = 600, ...props }: PreviewPlaybackProps<T> & PreviewInteractiveProps) {
  const [localIndex, setLocalIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const last = Math.max(0, steps.length - 1);
  const index = Math.max(0, Math.min(last, Math.trunc(stepIndex ?? localIndex)));
  const step = steps[index];
  const change = (next: number) => {
    const value = Math.max(0, Math.min(last, next));
    if (stepIndex === undefined) setLocalIndex(value);
    onStepChange?.(value);
  };

  useEffect(() => {
    if (!playing || index >= last) return;
    const timer = setTimeout(() => {
      const next = index + 1;
      if (next === last) setPlaying(false);
      if (stepIndex === undefined) setLocalIndex(next);
      onStepChange?.(next);
    }, Math.max(50, intervalMs / speed));
    return () => clearTimeout(timer);
  }, [playing, index, last, intervalMs, speed, stepIndex, onStepChange]);

  const running = playing && index < last;

  return (
    <PreviewInteractiveLayout
      {...props}
      layout={props.layout ?? "split"}
      lineNumbers={props.lineNumbers ?? true}
      highlights={step?.highlights ?? props.highlights}
      previewDescription={step?.description ?? props.previewDescription}
      controls={<>{props.controls}
          <div className="mf-preview-interactive-playback">
            <button type="button" disabled={!step || index === 0} onClick={() => { setPlaying(false); change(0); }}>Reset</button>
            <button type="button" disabled={!step || index === 0} onClick={() => { setPlaying(false); change(index - 1); }}>Previous</button>
            <button type="button" disabled={!step || last === 0} onClick={() => {
              if (running) setPlaying(false);
              else {
                if (index === last) change(0);
                setPlaying(true);
              }
            }}>{running ? "Pause" : "Play"}</button>
            <button type="button" disabled={!step || index === last} onClick={() => { setPlaying(false); change(index + 1); }}>Next</button>
            <input type="range" aria-label="Execution step" min={0} max={last} value={index} disabled={!step || last === 0} onChange={(event) => { setPlaying(false); change(Number(event.currentTarget.value)); }} />
            <span role="status">{step ? `${index + 1} / ${steps.length}` : "No steps"}</span>
            <button type="button" disabled={!step || index === last} onClick={() => { setPlaying(false); change(last); }}>Last</button>
            {[0.5, 1, 2].map((rate) => <button key={rate} type="button" aria-pressed={speed === rate} onClick={() => setSpeed(rate)}>{rate}x</button>)}
          </div>
      </>}
    >
      {step ? renderStep(step, index) : null}
    </PreviewInteractiveLayout>
  );
}
