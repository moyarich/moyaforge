import type { ConsoleHeaderContext } from "@moyarich/console";
import { useEffect, useId, useState, type ReactNode } from "react";
import {
  PanelRight,
  PanelBottom,
  Maximize2,
  Minimize2,
  X,
  Trash2,
} from "lucide-react";
import { PreviewOutput, type View } from "../Preview/index.js";
import { usePreview } from "../Preview/PreviewContext.js";
import {
  EditorContainer,
  EditorToolbar,
  EditorTools,
  EditorContent,
} from "../EditorContainer/index.js";
import {
  ResizablePanelGroup,
  ResizablePanel,
  ResizableHandle,
} from "../ResizablePanel/index.js";

/** Keep the editor, preview and output mounted when switching workspace layouts. */
export function LiveWorkspace({
  verticalEditorSize = 50,
  layout,
  editor,
  preview,
  children,
  onClearOutput,
  renderConsole,
  initialDirection = "vertical",
  busy = false,
  resetVersion,
}: {
  verticalEditorSize?: number;
  layout: View;
  editor: ReactNode;
  preview: ReactNode;
  children: ReactNode;
  onClearOutput?: () => void;
  renderConsole?: (
    header: (context: ConsoleHeaderContext) => ReactNode,
  ) => ReactNode;
  initialDirection?: "horizontal" | "vertical";
  busy?: boolean;
  resetVersion: number;
}) {
  const { outputOpen, setOutputOpen, outputLabel } = usePreview();
  const [maximized, setMaximized] = useState(false);
  const [dockDirection, setDockDirection] = useState(initialDirection);
  useEffect(() => {
    if (!outputOpen) setMaximized(false);
  }, [outputOpen]);
  const id = useId();
  const [splitSizes, setSplitSizes] = useState<
    Record<"horizontal" | "vertical", Record<string, number>>
  >({ horizontal: {}, vertical: {} });
  const editorSize = layout === "split-vertical" ? verticalEditorSize : 50;
  const splitDirection =
    layout === "split-vertical" ? "vertical" : "horizontal";
  const [dockSizes, setDockSizes] = useState<
    Record<"horizontal" | "vertical", Record<string, number>>
  >({ horizontal: {}, vertical: {} });
  useEffect(() => {
    if (!resetVersion) return;
    setDockDirection(initialDirection);
    setMaximized(false);
    setSplitSizes({ horizontal: {}, vertical: {} });
    setDockSizes({ horizontal: {}, vertical: {} });
  }, [resetVersion, initialDirection]);
  const outputOnly = outputOpen && maximized;
  const renderDockToolbar = (context?: ConsoleHeaderContext) => (
    <EditorToolbar className="mf-preview-code-editor-dock-bar">
      <span>{outputLabel}</span>
      {context?.start}
      {context?.end}
      <EditorTools className="mf-preview-code-editor-console-actions">
        <button
          type="button"
          className="mf-preview-action"
          aria-label={
            dockDirection === "vertical"
              ? "Dock output right"
              : "Dock output bottom"
          }
          title={
            dockDirection === "vertical"
              ? "Dock output right"
              : "Dock output bottom"
          }
          onClick={() =>
            setDockDirection(
              dockDirection === "vertical" ? "horizontal" : "vertical",
            )
          }
        >
          {dockDirection === "vertical" ? (
            <PanelRight size={15} aria-hidden="true" />
          ) : (
            <PanelBottom size={15} aria-hidden="true" />
          )}
        </button>
        {onClearOutput && (
          <button
            type="button"
            className="mf-preview-action"
            aria-label="Clear console"
            title="Clear console"
            onClick={onClearOutput}
          >
            <Trash2 size={15} aria-hidden="true" />
          </button>
        )}
        <button
          type="button"
          className="mf-preview-action"
          aria-label={maximized ? "Restore output" : "Maximize output"}
          title={maximized ? "Restore output" : "Maximize output"}
          onClick={() => setMaximized(!maximized)}
        >
          {maximized ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
        </button>
        {context?.actions}
        <button
          type="button"
          className="mf-preview-action"
          aria-label="Close output"
          title="Close output"
          onClick={() => {
            setMaximized(false);
            setOutputOpen(false);
          }}
        >
          <X size={15} />
        </button>
      </EditorTools>
    </EditorToolbar>
  );
  return (
    <ResizablePanelGroup
      direction={dockDirection}
      sizes={dockSizes[dockDirection]}
      onLayoutChange={(sizes) =>
        setDockSizes((current) => ({ ...current, [dockDirection]: sizes }))
      }
    >
      <ResizablePanel
        id={`${id}-main`}
        defaultSize={dockDirection === "horizontal" ? 70 : 75}
        minSize={20}
        hidden={outputOnly}
      >
        <ResizablePanelGroup
          direction={splitDirection}
          sizes={splitSizes[splitDirection]}
          onLayoutChange={(sizes) =>
            setSplitSizes((current) => ({
              ...current,
              [splitDirection]: sizes,
            }))
          }
        >
          <ResizablePanel
            id={`${id}-editor`}
            defaultSize={editorSize}
            minSize={20}
            hidden={layout === "preview"}
          >
            <div className="mf-preview-code-editor-source">{editor}</div>
          </ResizablePanel>
          <ResizableHandle
            aria-label="Resize editor and preview"
            hidden={layout !== "split" && layout !== "split-vertical"}
          />
          <ResizablePanel
            id={`${id}-preview`}
            defaultSize={100 - editorSize}
            minSize={20}
            hidden={layout === "code"}
          >
            <div className="mf-preview-code-editor-stage">{preview}</div>
          </ResizablePanel>
        </ResizablePanelGroup>
      </ResizablePanel>
      <ResizableHandle
        aria-label="Resize console"
        hidden={!outputOpen || outputOnly}
      />
      <ResizablePanel
        id={`${id}-output`}
        defaultSize={dockDirection === "horizontal" ? 30 : 25}
        minSize={10}
        hidden={!outputOpen}
      >
        <PreviewOutput
          className="mf-preview-code-editor-output mf-preview-code-editor-dock"
          aria-busy={busy}
        >
          <EditorContainer className="mf-preview-code-editor-dock-shell">
            {!renderConsole && renderDockToolbar()}
            <EditorContent>
              {renderConsole?.(renderDockToolbar)}
              {children}
            </EditorContent>
          </EditorContainer>
        </PreviewOutput>
      </ResizablePanel>
    </ResizablePanelGroup>
  );
}
