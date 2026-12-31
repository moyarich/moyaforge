import "@moyarich/moyaforge-monaco/styles.css";
import { MonacoEditorReact, type MonacoEditorReactProps } from "@moyarich/moyaforge-monaco/components/MonacoEditorReact";
import { useState } from "react";
import { PreviewCodeEditor } from "../../../../src/components/PreviewCodeEditor/index.js";
import "./Example.css";

const source =
  "let total = 0;\nfor (const value of [1, 2, 3]) {\n  total += value;\n}";
const files = [{ name: "algorithm.ts", value: source, language: "typescript" }];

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
      <PreviewCodeEditor
        renderEditor={({ files, activeFile, onFileChange, readOnly, theme, options, decorations, overflowHost, onMount }) => (
          <MonacoEditorReact
            files={files}
            activeFile={activeFile.name}
            onFileChange={onFileChange}
            readOnly={readOnly || activeFile.readOnly}
            height="100%"
            theme={theme}
            onMount={onMount}
            options={{ ...options, overflowWidgetsDomNode: overflowHost } as MonacoEditorReactProps["options"]}
            decorations={decorations as MonacoEditorReactProps["decorations"]}
          />
        )}
        title="Source highlighting"
        files={files}
        highlights={highlights}
      />
    </div>
  );
}
