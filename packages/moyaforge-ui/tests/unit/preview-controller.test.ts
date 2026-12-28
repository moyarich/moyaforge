import { describe, expect, it, vi } from "vitest";
import { createPlaybackController } from "../../src/components/PlaybackControls/playbackController.js";

describe("preview controller", () => {
  it("retains arbitrary steps and supports independent subscribers", () => {
    const controller = createPlaybackController<number>();
    const first = vi.fn();
    const second = vi.fn();
    const unsubscribe = controller.subscribe(first);
    controller.subscribe(second);
    controller.appendStep(1);
    unsubscribe();
    controller.appendStep(2);
    controller.next();
    expect(controller.getSnapshot().steps[1]).toBe(2);
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(3);
    controller.dispose();
  });

  it("stops playback at the last step", () => {
    vi.useFakeTimers();
    const controller = createPlaybackController({
      steps: [{ state: 0 }, { state: 1 }],
      intervalMs: 100,
    });
    try {
      controller.play();
      vi.advanceTimersByTime(100);
      expect(controller.getSnapshot()).toMatchObject({
        index: 1,
        playing: false,
      });
    } finally {
      controller.dispose();
      vi.useRealTimers();
    }
  });
});
