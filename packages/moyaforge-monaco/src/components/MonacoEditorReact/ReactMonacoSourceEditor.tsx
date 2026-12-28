import { useOverflowTheme } from "../../hooks/useOverflowTheme.js";
import { useEffect, useState } from "react";
import type { editor } from "monaco-editor";
import { createEditorDecorations } from "./decorations.js";
import "./MonacoDecorations.css";
import { editorOptions } from "../editorOptions.js";
import "../../styles/MonacoLoading.css";
import "../MonacoFileSession/MonacoFileSession.css";
import { Editor, type EditorProps } from "@monaco-editor/react";
import { LoaderCircle } from "lucide-react";

/** Native React Monaco editor options. */
export interface ReactMonacoSourceEditorProps extends EditorProps {
  decorations?: readonly editor.IModelDeltaDecoration[];
}

/** Render React Monaco with default options and an accessible loading state. */
export function ReactMonacoSourceEditor({
  decorations,
  ...props
}: ReactMonacoSourceEditorProps) {
  useOverflowTheme(props.options?.overflowWidgetsDomNode);
  const [mounted, setMounted] = useState(false);
  const [instance, setInstance] = useState<editor.IStandaloneCodeEditor | null>(
    null,
  );
  useEffect(() => {
    if (!instance) return;
    const collection = createEditorDecorations(instance);
    const apply = () => collection.set(decorations ?? []);
    apply();
    const subscription = instance.onDidChangeModel(() => collection.clear());
    return () => {
      subscription.dispose();
      collection.clear();
    };
  }, [instance, decorations, props.path]);
  return (
    <Editor
      {...props}
      loading={
        props.loading ?? (
          <div
            data-moyaforge-monaco-loading=""
            className="mf-monaco-loading"
            role="status"
          >
            <LoaderCircle size={18} aria-hidden="true" />
            <span>Loading editor…</span>
          </div>
        )
      }
      onMount={(instance, monaco) => {
        setMounted(true);
        setInstance(instance);
        props.onMount?.(instance, monaco);
      }}
      options={editorOptions(
        {
          fontSize: 13,
          lineHeight: 22,
          fontFamily: "ui-monospace, SFMono-Regular, Consolas, monospace",
          padding: { top: 16, bottom: 16 },
          minimap: { enabled: false },
          scrollBeyondLastLine: false,
          automaticLayout: true,
          overviewRulerBorder: false,
          renderLineHighlight: "line",
          // Monaco 0.52's delayed word highlighter can reject on fast file switches.
          // Hosts can opt back in through options when using a runtime with the fix.
          occurrencesHighlight: "off",
          lineNumbersMinChars: 3,
          tabSize: 2,
          insertSpaces: true,
          detectIndentation: false,
          wordWrap: "on",
          smoothScrolling: true,
          // Avoid forcing the text layer onto a separate compositor layer.
          // Consumers can restore native layer hinting through editor options.
          disableLayerHinting: true,
          folding: true,
          glyphMargin: false,
          stickyScroll: { enabled: false },
          overviewRulerLanes: 0,
          hideCursorInOverviewRuler: true,
          // Floating Monaco menus need the document theme variables (Monaco 0.58).
          useShadowDOM: false,
          ...props.options,
        },
        mounted,
      )}
    />
  );
}
