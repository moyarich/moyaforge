import type { ReactNode } from "react";
import type { CodeHighlight } from "../HighlightedCode/highlightedCodeUtils.js";

/** A host-provided trace frame; the UI does not execute source. */
export interface PreviewStep<T> {
  state: T;
  highlights?: readonly CodeHighlight[];
  description?: ReactNode;
}

export interface PreviewPlaybackProps<T> {
  steps: readonly PreviewStep<T>[];
  stepIndex?: number;
  onStepChange?: (index: number) => void;
  renderStep: (step: PreviewStep<T>, index: number) => ReactNode;
  intervalMs?: number;
}

/** Consumer-owned playback; the step payload has no required shape. */
export interface PreviewControllerPlaybackProps<T> {
  controller: import("./playbackController.js").PreviewController<T>;
  renderStep: (step: T, index: number) => ReactNode;
  getHighlights?: (step: T, index: number) => readonly CodeHighlight[];
  getDescription?: (step: T, index: number) => ReactNode;
}
