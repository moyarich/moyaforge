import { alignOverflowHost } from "../../../../src/components/PreviewCodeEditor/alignOverflowHost.js";
import "@moyarich/moyaforge-monaco/styles.css";
import { MonacoEditorReact, type MonacoEditorReactProps } from "@moyarich/moyaforge-monaco/components/MonacoEditorReact";
import { PreviewCodeEditor } from "../../../../src/components/PreviewCodeEditor/index.js";
import type { ComponentProps } from "react";
import BigOPreview from "./BigOPreview.tsx";

type Props = ComponentProps<typeof PreviewCodeEditor>;

export default function BigOEditor(props: Props) {
  return (
    <PreviewCodeEditor
      renderEditor={({ files, activeFile, onFileChange, readOnly, theme, options, decorations, overflowHost }) => (
        <MonacoEditorReact
          files={files}
          activeFile={activeFile.name}
          onFileChange={onFileChange}
          readOnly={readOnly || activeFile.readOnly}
          height="100%"
          theme={theme}
          onMount={(editor) => {
            if (!options?.fixedOverflowWidgets) {
              editor.onDidDispose(alignOverflowHost(editor.getContainerDomNode(), overflowHost));
            }
          }}
          options={{ ...options, overflowWidgetsDomNode: overflowHost } as MonacoEditorReactProps["options"]}
          decorations={decorations as MonacoEditorReactProps["decorations"]}
        />
      )}
      {...props}
      runSource={undefined}
      direction={undefined}
      renderOutput={undefined}
      renderPreview={(currentFiles, output) => (
        <BigOPreview
          output={output}
          source={
            currentFiles.find((file) => file.name === "Example.tsx")?.value ??
            ""
          }
          styles={
            currentFiles.find((file) => file.name === "Example.css")?.value ??
            ""
          }
        />
      )}
    />
  );
}
