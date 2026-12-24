import { usePreviewController } from "../../../../src/components/PlaybackControls/index.js";
import { useEffect, useMemo, useRef } from "react";
import mitt from "mitt";
import {
  PreviewInteractive,
  type PreviewInteractiveHandle,
} from "../../../../src/components/PreviewInteractive/index.js";
import { createPreviewController } from "../../../../src/components/PlaybackControls/index.js";

type Events = { next: undefined; reset: undefined; highlight: number };
const files = { "example.ts": "const value = 1;\nconst doubled = value * 2;" };

export default function Example() {
  const controller = useMemo(() => createPreviewController({ steps: [1, 2] }), []);
  const { steps, index } = usePreviewController(controller);
  const events = useMemo(() => mitt<Events>(), []);
  const preview = useRef<PreviewInteractiveHandle>(null);

  useEffect(() => {
    const highlight = (line: number) => preview.current?.setHighlights([
      { file: "example.ts", startLine: line, endLine: line },
    ]);
    events.on("next", controller.next);
    events.on("reset", controller.reset);
    events.on("highlight", highlight);
    return () => {
      events.off("next", controller.next);
      events.off("reset", controller.reset);
      events.off("highlight", highlight);
      controller.pause();
    };
  }, [controller, events]);

  return (
    <PreviewInteractive
      ref={preview}
      title="External events"
      files={files}

      controls={
        <>
          <button type="button" onClick={() => events.emit("next")}>Advance externally</button>
          <button type="button" onClick={() => events.emit("reset")}>Reset externally</button>
          <button type="button" onClick={() => events.emit("highlight", 2)}>Highlight line 2</button>
        </>
      }
    >
      <output>{steps[index]}</output>
    </PreviewInteractive>
  );
}
