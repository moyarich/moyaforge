import "@moyarich/moyaforge-monaco/styles.css";
import { MonacoEditorReact } from "@moyarich/moyaforge-monaco/components/MonacoEditorReact";
import { useState } from "react";
import { MonacoEditorPanel } from "../../../../../src/components/MonacoEditorPanel/index.js";

export default function MultiFileEditor() {
  const [saved, setSaved] = useState("");
  const [files, setFiles] = useState([
    {
      name: "App.tsx",
      value:
        "export default function App() {\n  return <h1>Hello, MoyaForge!</h1>;\n}\n",
    },
    { name: "styles.css", value: "h1 {\n  color: royalblue;\n}\n" },
    {
      name: "package.json",
      value: '{\n  "name": "my-app",\n  "private": true\n}\n',
      readOnly: true,
    },
  ]);
  return (
    <div>
      <MonacoEditorPanel
        files={files}
        onFileChange={(name, value) =>
          setFiles((current) =>
            current.map((file) =>
              file.name === name ? { ...file, value } : file,
            ),
          )
        }
        renderEditor={({ files, activeFile, onFileChange, readOnly }) => (
          <MonacoEditorReact
            files={files}
            activeFile={activeFile.name}
            onFileChange={onFileChange}
            readOnly={readOnly || activeFile.readOnly}
            height={320}
          />
        )}
        onSave={(name, value) =>
          setSaved(
            `${name} captured in React state (${value.length} characters).`,
          )
        }
      />
      <p role="status">
        {saved ||
          "Edit a file and click Save, or press Ctrl/Cmd+S. Saving here captures the file in React state."}
      </p>
    </div>
  );
}
