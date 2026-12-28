import { useState } from "react";
import { PreviewCode } from "../../../../src/components/PreviewCode/index.js";
import "./Example.css";

const source =
  "let total = 0;\nfor (const value of [1, 2, 3]) {\n  total += value;\n}";
const files = [{ label: "algorithm.ts", code: source, language: "typescript" }];

export default function Example() {
  const [line, setLine] = useState(1);
  const highlights = line
    ? [{ file: "algorithm.ts", startLine: line, endLine: line }]
    : [];
  return (
    <div className="mf-highlight-example">
      <div className="mf-highlight-example-controls">
        <button
          type="button"
          disabled={line <= 1}
          onClick={() => setLine(line - 1)}
        >
          Previous
        </button>
        <button
          type="button"
          disabled={line >= 4}
          onClick={() => setLine(line + 1)}
        >
          Next
        </button>
        <button type="button" onClick={() => setLine(0)}>
          Clear
        </button>
        <span role="status">{line ? `Line ${line}` : "No highlight"}</span>
      </div>
      <PreviewCode files={files} highlights={highlights} sourceOnly>
        {null}
      </PreviewCode>
    </div>
  );
}
