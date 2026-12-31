import "@moyarich/moyaforge-monaco/styles.css";
import { MonacoEditorReact } from "@moyarich/moyaforge-monaco/components/MonacoEditorReact";
import { MonacoEditorTypeFox } from "@moyarich/moyaforge-monaco/components/MonacoEditorTypeFox";
import { MonacoEditorPanel } from "../../../src/components/MonacoEditorPanel/index.js";
import { TypeFoxEditorPanel } from "../../../src/components/TypeFoxEditorPanel/index.js";

const reactFiles = [
  { name: "react.tsx", value: "export const reactEditor = true;" },
];
const typefoxFiles = [
  { name: "typefox.tsx", value: "export const typefoxEditor = true;" },
];

export default function SharedMonacoExample() {
  // Shared services are initialized by the playground in main.tsx.
  return (
    <div
      style={{
        display: "grid",
        width: "100%",
        minWidth: 0,
        gridTemplateColumns: "minmax(0, 1fr)",
        gap: 16,
      }}
    >
      <section aria-label="React Monaco editor">
        <h3>React Monaco</h3>
        <MonacoEditorPanel
          files={reactFiles}
          renderEditor={({ files, activeFile, onFileChange, readOnly }) => (
            <MonacoEditorReact
              files={files}
              activeFile={activeFile.name}
              onFileChange={onFileChange}
              readOnly={readOnly}
              height={220}
            />
          )}
        />
      </section>
      <section aria-label="TypeFox Monaco editor">
        <h3>TypeFox</h3>
        <TypeFoxEditorPanel
          files={typefoxFiles}
          renderEditor={({ files, activeFile, onFileChange, readOnly }) => (
            <MonacoEditorTypeFox
              files={files}
              activeFile={activeFile.name}
              onFileChange={onFileChange}
              readOnly={readOnly}
              height={220}
            />
          )}
        />
      </section>
    </div>
  );
}
