import { useEffect, useState, type ReactNode } from "react";
import { PreviewInteractive } from "../PreviewInteractive/index.js";
import type { CodeHighlight } from "../HighlightedCode/highlightedCodeUtils.js";
import "./AlgorithmVisualizer.css";

export type { CodeHighlight } from "../HighlightedCode/highlightedCodeUtils.js";

/** A host-provided trace frame; the UI does not execute source. */
export interface AlgorithmStep<T> {
  state: T;
  highlights?: readonly CodeHighlight[];
  description?: ReactNode;
}

export interface AlgorithmVisualizerProps<T> {
  title: string;
  files: Readonly<Record<string, string>>;
  steps: readonly AlgorithmStep<T>[];
  stepIndex?: number;
  onStepChange?: (index: number) => void;
  renderStep: (step: AlgorithmStep<T>, index: number) => ReactNode;
  controls?: ReactNode;
  output?: ReactNode;
  className?: string;
  intervalMs?: number;
  resizable?: boolean;
  layout?: "stacked" | "split";
  headerDetails?: ReactNode;
}

/** Present a trace with source highlighting and playback, without a runtime dependency. */
export function AlgorithmVisualizer<T>({
  title,
  files,
  steps,
  stepIndex,
  onStepChange,
  renderStep,
  controls,
  output,
  className,
  intervalMs = 600,
  resizable,
  layout = "split",
  headerDetails,
}: AlgorithmVisualizerProps<T>) {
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
      if (stepIndex === undefined) setLocalIndex(next);
      onStepChange?.(next);
    }, Math.max(50, intervalMs / speed));
    return () => clearTimeout(timer);
  }, [playing, index, last, intervalMs, speed, stepIndex, onStepChange]);

  const running = playing && index < last;
  return (
    <PreviewInteractive
      title={title}
      layout={layout}
      headerDetails={headerDetails}
      lineNumbers
      files={files}
      highlights={step?.highlights}
      className={["mf-algorithm-visualizer", className].filter(Boolean).join(" ")}
      resizable={resizable}
      output={output}
      controls={
        <>
          {controls}
          <div className="mf-algorithm-visualizer-playback">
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
        </>
      }
      previewDescription={step?.description}
    >
      {step ? renderStep(step, index) : null}
    </PreviewInteractive>
  );
}
