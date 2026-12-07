import "./ActionExample.css";
import { useState } from "react";
import { PreviewInteractive } from "../../../../src/components/PreviewInteractive/index.js";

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
      files={{ "Example.tsx": source, "ActionExample.css": styles }}
      output={
        <p className="preview-action-result">
          {count === 0
            ? "No actions recorded yet."
            : `Latest event: action ${count} recorded.`}
        </p>
      }
      outputLabel="Status"
      defaultOutputOpen={false}
    >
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
    </PreviewInteractive>
  );
}
