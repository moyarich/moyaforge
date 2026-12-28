import "./ActionExample.css";
import { useState } from "react";
import {
  PreviewInteractive,
  PreviewInteractiveSource,
  PreviewInteractiveOutput,
  PreviewInteractiveContent,
} from "../../../../src/components/PreviewInteractive/index.js";

export default function Example({
  source,
  styles,
}: {
  source: string;
  styles: string;
}) {
  const [count, setCount] = useState(0);

  return (
    <PreviewInteractive
      title="Count actions"
      outputLabel="Status"
      showOutput={false}
    >
      <PreviewInteractiveSource
        files={{ "Example.tsx": source, "ActionExample.css": styles }}
      />
      <PreviewInteractiveOutput>
        <p className="preview-action-result">
          {count === 0
            ? "No actions recorded yet."
            : `Latest event: action ${count} recorded.`}
        </p>
      </PreviewInteractiveOutput>
      <PreviewInteractiveContent>
        <div className="preview-action-example">
          <button
            type="button"
            onClick={() => setCount((current) => current + 1)}
          >
            Record an action
          </button>
          <span role="status">
            {count} {count === 1 ? "action" : "actions"} recorded
          </span>
        </div>
      </PreviewInteractiveContent>
    </PreviewInteractive>
  );
}
