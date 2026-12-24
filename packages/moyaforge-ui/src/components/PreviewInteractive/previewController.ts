import mitt, { type Emitter } from "mitt";
import type { PreviewStep } from "./previewPlaybackTypes.js";

export interface PreviewSnapshot<T> {
  readonly steps: readonly PreviewStep<T>[];
  readonly index: number;
  readonly playing: boolean;
  readonly speed: number;
}

export type PreviewEvents<T> = {
  change: PreviewSnapshot<T>;
  step: PreviewStep<T>;
};

export function createPreviewController<
  T,
  Events extends Record<string | symbol, unknown> = Record<never, never>,
>(options: { steps?: readonly PreviewStep<T>[]; intervalMs?: number } = {}) {
  const events = mitt<PreviewEvents<T> & Omit<Events, keyof PreviewEvents<T>>>();
  const internal = events as unknown as Emitter<PreviewEvents<T>>;
  let snapshot: PreviewSnapshot<T> = {
    steps: [...(options.steps ?? [])],
    index: 0,
    playing: false,
    speed: 1,
  };
  let timer: ReturnType<typeof setTimeout> | undefined;
  const listeners = new Set<() => void>();
  const stopTimer = () => {
    clearTimeout(timer);
    timer = undefined;
  };
  const update = (next: PreviewSnapshot<T>) => {
    const previous = snapshot;
    snapshot = next;
    for (const listener of listeners) listener();
    internal.emit("change", snapshot);
    const step = snapshot.steps[snapshot.index];
    if (step && step !== previous.steps[previous.index]) internal.emit("step", step);
  };
  const schedule = () => {
    stopTimer();
    if (!snapshot.playing) return;
    timer = setTimeout(() => {
      const index = snapshot.index + 1;
      update({ ...snapshot, index, playing: index < snapshot.steps.length - 1 });
      schedule();
    }, Math.max(50, (options.intervalMs ?? 600) / snapshot.speed));
  };
  const pause = () => {
    stopTimer();
    if (snapshot.playing) update({ ...snapshot, playing: false });
  };
  const seek = (index: number) => {
    if (!Number.isFinite(index)) return;
    stopTimer();
    update({ ...snapshot, playing: false, index: Math.max(0, Math.min(snapshot.steps.length - 1, Math.trunc(index))) });
  };
  return {
    events,
    getSnapshot: () => snapshot,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    appendStep(step: PreviewStep<T>) {
      update({ ...snapshot, steps: [...snapshot.steps, step] });
    },
    setSteps(steps: readonly PreviewStep<T>[]) {
      stopTimer();
      update({ ...snapshot, steps: [...steps], index: Math.max(0, Math.min(snapshot.index, steps.length - 1)), playing: false });
    },
    seek,
    pause,
    play() {
      if (snapshot.steps.length < 2 || snapshot.playing) return;
      update({ ...snapshot, index: snapshot.index >= snapshot.steps.length - 1 ? 0 : snapshot.index, playing: true });
      schedule();
    },
    setSpeed(speed: number) {
      if (!Number.isFinite(speed) || speed <= 0) return;
      update({ ...snapshot, speed });
      schedule();
    },
    dispose() {
      stopTimer();
      snapshot = { ...snapshot, playing: false };
      listeners.clear();
      events.all.clear();
    },
  };
}

export type PreviewController<T> = ReturnType<typeof createPreviewController<T>>;
