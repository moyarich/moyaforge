import "@moyarich/moyaforge-monaco/styles.css";
import { MonacoEditorReact, type MonacoEditorReactProps } from "@moyarich/moyaforge-monaco/components/MonacoEditorReact";
import { Console, useConsoleMessages } from "@moyarich/console";
import "@moyarich/console/styles.css";
import { PreviewCodeEditor } from "../../../../src/components/PreviewCodeEditor/index.js";

const initialSource = `console.log("Log message", { ready: true });
console.log("Numbers", [1, 2, 3]);
console.warn("Example warning");`;

export default function HookConsoleExample({ source }: { source: string }) {
  const {
    messages,
    console: output,
    clear,
  } = useConsoleMessages({
    source: "preview-code-editor",
  });

  return (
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
      title="Console with useConsoleMessages"
      usageSource={source}
      usageFileName="HookConsoleExample.tsx"
      files={[
        { name: "example.js", language: "javascript", value: initialSource },
      ]}
      outputLabel="Console"
      direction="vertical"
      height={176}
      options={{ minimap: { enabled: false }, wordWrap: "on" }}
      runSource={(files) => {
        clear();
        try {
          new Function("console", files[0]?.value ?? "")(output);
        } catch (error) {
          output.error(error);
        }
      }}
      renderOutput={({ state, clear: clearRun }) => (
        <Console
          messages={state.status === "idle" ? [] : messages}
          onClear={() => {
            clear();
            clearRun();
          }}
          emptyMessage="Run the example to see its logs."
        />
      )}
    />
  );
}
