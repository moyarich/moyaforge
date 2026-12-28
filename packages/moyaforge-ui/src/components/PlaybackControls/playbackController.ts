export interface PlaybackSnapshot<T> {
  readonly steps: readonly T[];
  readonly index: number;
  readonly playing: boolean;
  readonly speed: number;
}

export function createPlaybackController<T>(
  options: { steps?: readonly T[]; intervalMs?: number } = {},
) {
  let snapshot: PlaybackSnapshot<T> = {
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
  const update = (next: PlaybackSnapshot<T>) => {
    snapshot = next;
    for (const listener of listeners) listener();
  };
  const schedule = () => {
    stopTimer();
    if (!snapshot.playing) return;
    timer = setTimeout(
      () => {
        const index = snapshot.index + 1;
        update({
          ...snapshot,
          index,
          playing: index < snapshot.steps.length - 1,
        });
        schedule();
      },
      Math.max(50, (options.intervalMs ?? 600) / snapshot.speed),
    );
  };
  const pause = () => {
    stopTimer();
    if (snapshot.playing) update({ ...snapshot, playing: false });
  };
  const seek = (index: number) => {
    if (!Number.isFinite(index)) return;
    stopTimer();
    update({
      ...snapshot,
      playing: false,
      index: Math.max(
        0,
        Math.min(snapshot.steps.length - 1, Math.trunc(index)),
      ),
    });
  };
  return {
    getSnapshot: () => snapshot,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    appendStep(step: T) {
      update({ ...snapshot, steps: [...snapshot.steps, step] });
    },
    setSteps(steps: readonly T[]) {
      stopTimer();
      update({
        ...snapshot,
        steps: [...steps],
        index: Math.max(0, Math.min(snapshot.index, steps.length - 1)),
        playing: false,
      });
    },
    seek,
    next: () => seek(snapshot.index + 1),
    previous: () => seek(snapshot.index - 1),
    reset: () => seek(0),
    pause,
    play() {
      if (snapshot.steps.length < 2 || snapshot.playing) return;
      update({
        ...snapshot,
        index: snapshot.index >= snapshot.steps.length - 1 ? 0 : snapshot.index,
        playing: true,
      });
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
    },
  };
}

export type PlaybackController<T> = ReturnType<
  typeof createPlaybackController<T>
>;
