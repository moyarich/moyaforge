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
        <MonacoEditorPanel files={reactFiles} height={220} />
      </section>
      <section aria-label="TypeFox Monaco editor">
        <h3>TypeFox</h3>
        <TypeFoxEditorPanel files={typefoxFiles} height={220} />
      </section>
    </div>
  );
}
