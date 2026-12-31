import "@moyarich/moyaforge-monaco/styles.css";
import { MonacoEditorReact, type MonacoEditorReactProps } from "@moyarich/moyaforge-monaco/components/MonacoEditorReact";
import { useId, useState } from "react";
import { PreviewActions } from "../../../../src/components/Preview/index.js";
import { PreviewCodeEditor } from "../../../../src/components/PreviewCodeEditor/index.js";
import { Console } from "@moyarich/console";
import {
  createConsoleEventEmitter,
  createConsoleProxy,
  type ConsoleMessageData,
} from "@moyarich/console-core";
import "@moyarich/console/styles.css";
import consoleStyles from "./console.css?raw";

const source = [
  'console.log("Example started");',
  'console.warn("Example warning");',
  'console.error("Example error");',
].join("\n");

export default function Example({ source: usageSource }: { source: string }) {
  const [errorsOnly, setErrorsOnly] = useState(false);
  const consoleScope = useId();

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
      title="JavaScript console"
      usageSource={usageSource}
      usageFileName="Example.tsx"
      outputLabel="Console"
      direction="vertical"
      height={176}
      options={{ minimap: { enabled: false }, wordWrap: "on" }}
      files={[
        { name: "example.js", language: "javascript", value: source },
        { name: "console.css", language: "css", value: consoleStyles },
      ]}
      runSource={(files) => {
        const messages: ConsoleMessageData[] = [];
        const events = createConsoleEventEmitter();
        events.on("message", (message) => messages.push(message));
        events.on("clear", () => {
          messages.length = 0;
        });
        const output = createConsoleProxy({ events });
        try {
          const script = files.find((file) => file.name === "example.js");
          new Function("console", script?.value ?? "")(output);
        } catch (error) {
          output.error(error);
        } finally {
          events.removeAllListeners();
        }
        return {
          messages,
          stylesheet:
            files.find((file) => file.name === "console.css")?.value ??
            consoleStyles,
        };
      }}
      renderOutput={({ state, clear }) => (
        <>
          <PreviewActions role="group" aria-label="Output actions">
            <button
              type="button"
              className={
                errorsOnly ? "mf-preview-action is-active" : "mf-preview-action"
              }
              aria-pressed={errorsOnly}
              onClick={() => setErrorsOnly((current) => !current)}
            >
              Errors only
            </button>
            <button
              type="button"
              className="mf-preview-action"
              disabled={state.status === "idle"}
              onClick={clear}
            >
              Clear logs
            </button>
          </PreviewActions>
          <div id={consoleScope}>
            <style>{`@scope ([id="${consoleScope}"]) { ${state.status === "success" ? state.output.stylesheet : consoleStyles} }`}</style>
            <Console
              messages={state.status === "success" ? state.output.messages : []}
              filter={
                errorsOnly
                  ? ({ message }) => message.method === "error"
                  : undefined
              }
              header={null}
              className="example-console"
              emptyMessage={
                errorsOnly
                  ? "No errors to show."
                  : "Run the example to see its logs."
              }
            />
          </div>
        </>
      )}
    />
  );
}
