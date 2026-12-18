import React, { useState } from "react";
import Editor from "@monaco-editor/react";
import declarations from "virtual:moyaforge-monaco/react-types";
import {
  configureReactWorkers,
  monaco,
} from "@moyarich/moyaforge-monaco/workers/configureReactWorkers";

configureReactWorkers({ typescript: { declarationLibraries: declarations } });

const source = [
  'import { useState } from "react";',
  'import { createRoot } from "react-dom/client";',
  "const [count] = useState(1);",
  "const label: string = count;",
  "createRoot(document.body).render(<div>{count}</div>);",
].join("\n");

export default function ReactTypesFixture() {
  const [result, setResult] = useState("Waiting");
  const [editor, setEditor] = useState(null);

  async function check() {
    try {
      const model = editor.getModel();
      const getWorker = await monaco.typescript.getTypeScriptWorker();
      const worker = await getWorker(model.uri);
      const diagnostics = await worker.getSemanticDiagnostics(
        model.uri.toString(),
      );
      setResult(JSON.stringify(diagnostics.map(({ code }) => code)));
    } catch (error) {
      setResult(String(error));
    }
  }

  return (
    <main>
      <h1>React type checking</h1>
      <Editor
        height="320px"
        path="file:///example.tsx"
        defaultLanguage="typescript"
        defaultValue={source}
        onMount={setEditor}
      />
      <button disabled={!editor} onClick={check}>
        Check types
      </button>
      <output aria-label="Diagnostics">{result}</output>
    </main>
  );
}
