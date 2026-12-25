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
export function ReactMonacoSourceEditor({ decorations, ...props }: ReactMonacoSourceEditorProps) {
  useOverflowTheme(props.options?.overflowWidgetsDomNode);
  const [mounted, setMounted] = useState(false);
  const [instance, setInstance] = useState<editor.IStandaloneCodeEditor | null>(null);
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
  useEffect(() => {
    if (!instance) return;
    const win = instance.getDomNode()?.ownerDocument.defaultView;
    if (!win) return;
    let frame: number | undefined;
    const repaint = () => {
      if (frame !== undefined) win.cancelAnimationFrame(frame);
      frame = win.requestAnimationFrame(() => {
        frame = undefined;
        // Refresh the native view without replacing the model, cursor or selection.
        instance.render(true);
      });
    };
    const onModifier = (event: KeyboardEvent) => {
      if (event.key === "Meta" || event.key === "Control") repaint();
    };
    const node = instance.getDomNode();
    node?.addEventListener("keydown", onModifier);
    node?.addEventListener("keyup", onModifier);
    return () => {
      node?.removeEventListener("keydown", onModifier);
      node?.removeEventListener("keyup", onModifier);
      if (frame !== undefined) win.cancelAnimationFrame(frame);
    };
  }, [instance]);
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
