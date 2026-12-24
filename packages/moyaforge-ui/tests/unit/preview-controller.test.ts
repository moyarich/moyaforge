import { describe, expect, it, vi } from "vitest";
import { createPreviewController } from "../../src/components/PreviewInteractive/previewController.js";

describe("preview controller", () => {
  it("retains steps and delivers typed custom events", () => {
    const controller = createPreviewController<number, { custom: number }>();
    const listener = vi.fn();
    controller.events.on("custom", listener);
    controller.events.emit("custom", 2);
    controller.appendStep({ state: 1 });
    controller.appendStep({ state: 2 });
    controller.seek(1);
    expect(controller.getSnapshot().steps[1]?.state).toBe(2);
    expect(listener).toHaveBeenCalledWith(2);
    controller.dispose();
  });

  it("stops playback at the last step", () => {
    vi.useFakeTimers();
    const controller = createPreviewController({ steps: [{ state: 0 }, { state: 1 }], intervalMs: 100 });
    try {
      controller.play();
      vi.advanceTimersByTime(100);
      expect(controller.getSnapshot()).toMatchObject({ index: 1, playing: false });
    } finally {
      controller.dispose();
      vi.useRealTimers();
    }
  });
});
