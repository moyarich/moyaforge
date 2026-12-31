import "@moyarich/moyaforge-monaco/styles.css";
import { MonacoEditorReact } from "@moyarich/moyaforge-monaco/components/MonacoEditorReact";
import { MonacoEditorPanel } from "../../../../../src/components/MonacoEditorPanel/index.js";

export default function ReadOnlyEditor() {
  return (
    <MonacoEditorPanel
      readOnly
      renderEditor={({ files, activeFile, onFileChange, readOnly }) => (
          <MonacoEditorReact
            files={files}
            activeFile={activeFile.name}
            onFileChange={onFileChange}
            readOnly={readOnly || activeFile.readOnly}
            height={220}
          />
        )}
      files={[
        {
          name: "App.tsx",
          value:
            "export default function App() {\n  return <h1>Read-only example</h1>;\n}\n",
        },
        { name: "styles.css", value: "h1 { color: rebeccapurple; }\n" },
      ]}
    />
  );
}
