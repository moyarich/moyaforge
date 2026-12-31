import type { CodeHighlight } from "../HighlightedCode/highlightedCodeUtils.js";
export type { CodeHighlight } from "../HighlightedCode/highlightedCodeUtils.js";
import {
  Console,
  useConsoleMessages,
  type ConsoleHeaderContext,
} from "@moyarich/console";
import "@moyarich/console/styles.css";
import { createConsoleFilteringAddon } from "@moyarich/console-addon-filtering";
import { createConsoleSearchAddon } from "@moyarich/console-addon-search";
import { createConsoleDataExportAddon } from "@moyarich/console-addon-data-export";
import "@moyarich/console-addon-filtering/styles.css";
import "@moyarich/console-addon-search/styles.css";

import type {
  MonacoEditorReactProps,
  MonacoFile,
} from "@moyarich/moyaforge-monaco/components/MonacoEditorReact";

import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type CSSProperties,
} from "react";
import {
  Play,
  RotateCcw,
  PanelRight,
  Maximize2,
  Minimize2,
  X,
  Trash2,
  PanelBottom,
  LayoutGrid,
} from "lucide-react";
import {
  Preview,
  PreviewActions,
  PreviewPaneToggle,
  PreviewSplitToggle,
  type View,
  PreviewContent,
  PreviewHeader,
  PreviewTitle,
  PreviewOutput,
  PreviewOutputToggle,
} from "../Preview/index.js";
import { defaultRuntimes } from "../../runners/defaultRuntimes.js";
import { useRuntimeRegistry } from "../RuntimeProvider/index.js";
import {
  resolveRuntime,
  type CodeRuntime,
  type ExecutionEvent,
} from "../../runners/types.js";
import {
  EditorContainer,
  EditorToolbar,
  EditorTools,
  EditorContent,
} from "../EditorContainer/index.js";
import { usePreview } from "../Preview/PreviewContext.js";
import { MonacoEditorPanel } from "../MonacoEditorPanel/index.js";

import {
  ResizablePanelGroup,
  ResizablePanel,
  ResizableHandle,
} from "../ResizablePanel/index.js";

import { alignOverflowHost } from "./alignOverflowHost.js";

import "./PreviewCodeEditor.css";
import "./PreviewCodeEditorMonaco.css";

/** Discriminated result of a caller-owned preview execution. */
export type PreviewExecutionState<T> =
  | { status: "idle" }
  | { status: "running" }
  | { status: "stopped" }
  | { status: "success"; output: T }
  | { status: "error"; error: unknown };

/** Execution status and reset action supplied to the output renderer. */
export interface PreviewExecutionOutputProps<T> {
  state: PreviewExecutionState<T>;
  clear: () => void;
}

interface PreviewCodeEditorBaseProps {
  title: string;
  files: readonly MonacoFile[];
  usageSource?: string;
  usageFileName?: string;
  /** Initial editor height. Use "auto" to size the workspace from the preview content. */
  height?: number | string;
  /** Initial editor share of a vertical live split, in percent (20–80). */
  verticalEditorSize?: number;
  /** Allow resizing the outer preview frame. @default true */
  resizable?: boolean;
  /** Registered Monaco theme. Defaults to the surrounding color scheme. */
  theme?: string;
  options?: MonacoEditorReactProps["options"];
  /** Controlled decorations keyed by file name. */
  decorations?: MonacoEditorReactProps["decorations"];
  highlights?: readonly CodeHighlight[];
  tools?: ReactNode;
  runtimes?: readonly CodeRuntime[];
  onExecutionEvent?: (event: ExecutionEvent) => void;
  outputLabel?: string;
  /** Execute the initial source on mount in explicit execution mode. @default false */
  autoRun?: boolean;
  showOutput?: boolean;
  onOutputChange?: (visible: boolean) => void;
  showBreadcrumbs?: boolean;
  renderBreadcrumbs?: (file: MonacoFile) => ReactNode;
}

/** Choose either live renderPreview mode or explicit runSource and renderOutput mode. */
export type PreviewCodeEditorProps<T = unknown> = PreviewCodeEditorBaseProps &
  (
    | {
        renderPreview: (
          files: readonly MonacoFile[],
          console: globalThis.Console,
        ) => ReactNode;
        runSource?: never;
        renderOutput?: () => ReactNode;
        /** Initial live preview layout, also used when resetting the workspace. */
        layout?: View;
        direction?: never;
      }
    | {
        renderPreview?: never;
        layout?: never;
        runSource: (
          files: readonly MonacoFile[],
          signal: AbortSignal,
        ) => T | Promise<T>;
        renderOutput: (props: PreviewExecutionOutputProps<T>) => ReactNode;
        direction?: "horizontal" | "vertical";
      }
    | {
        renderPreview?: never;
        layout?: never;
        runSource?: never;
        renderOutput?: (props: PreviewExecutionOutputProps<T>) => ReactNode;
        direction?: "horizontal" | "vertical";
      }
  );

/** Live preview or explicit execution with consumer-owned output. */
export function PreviewCodeEditor<T = unknown>({
  title,
  files,
  renderPreview,
  runSource,
  renderOutput,
  runtimes = [],
  onExecutionEvent,
  direction = "horizontal",
  layout: initialLayout = "split",
  usageSource,
  usageFileName = "PreviewCodeEditor.tsx",
  height = 320,
  verticalEditorSize = 50,
  resizable = true,
  theme,
  options,
  decorations,
  highlights = [],
  tools,
  showBreadcrumbs = false,
  renderBreadcrumbs,
  outputLabel = renderOutput ? "Output" : "Console",
  autoRun = false,
  showOutput,
  onOutputChange,
}: PreviewCodeEditorProps<T>) {
  const [layout, setLayout] = useState<View>(initialLayout);
  const [expanded, setExpanded] = useState(false);
  const workspaceDialog = useRef<HTMLDialogElement>(null);
  const [overlayHost, setOverlayHost] = useState<HTMLDivElement | null>(null);
  const expandButton = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    const dialog = workspaceDialog.current;
    if (!dialog) return;
    // Keep the same mounted workspace in both modes. The native modal top layer
    // escapes ancestor stacking contexts and makes the documentation page inert.
    if (expanded && !dialog.matches(":modal")) {
      if (dialog.open) dialog.close();
      dialog.showModal();
      expandButton.current?.focus({ preventScroll: true });
    } else if (!expanded && dialog.matches(":modal")) {
      dialog.close();
      dialog.show();
      expandButton.current?.focus({ preventScroll: true });
    }
  }, [expanded]);
  const [layoutReset, setLayoutReset] = useState(0);
  const inheritedRuntimes = useRuntimeRegistry();
  const [activeFile, setActiveFile] = useState(
    () => files.find((file) => !file.readOnly)?.name ?? files[0]?.name,
  );
  const [initialFiles] = useState(() => files.map((file) => ({ ...file })));
  const [currentFiles, setCurrentFiles] = useState(() =>
    files.map((file) => ({ ...file })),
  );
  const [execution, setExecution] = useState<PreviewExecutionState<T>>({
    status: "idle",
  });
  const {
    messages,
    console: outputConsole,
    clear: clearMessages,
  } = useConsoleMessages();
  const [addons] = useState(() => [
    createConsoleFilteringAddon({
      controls: { translations: { filterOutput: "Filter output" } },
    }),
    createConsoleSearchAddon({
      translations: {
        caseSensitive: "Match case",
        matchCount: "{current}/{total}",
      },
    }),
    createConsoleDataExportAddon(),
  ]);
  const explicit = !renderPreview;
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);

  function clear() {
    active.current?.abort();
    active.current = null;
    setExecution({ status: "idle" });
    clearMessages();
  }

  function stop() {
    active.current?.abort();
    active.current = null;
    setExecution({ status: "stopped" });
  }

  async function run() {
    if (!explicit) return;
    active.current?.abort();
    const controller = new AbortController();
    active.current = controller;
    setExecution({ status: "running" });
    clearMessages();
    try {
      let output: T;
      if (runSource) {
        output = await runSource(
          currentFiles.map((file) => ({ ...file })),
          controller.signal,
        );
      } else {
        const file = currentFiles.find(
          (file) => file.name === activeFile && !file.readOnly,
        );
        if (!file) throw new Error("Select an editable program file.");
        const runtime = resolveRuntime(file, [
          ...runtimes,
          ...inheritedRuntimes,
          ...defaultRuntimes,
        ]);
        if (!runtime)
          throw new Error(
            "No runtime registered for " + (file.language ?? file.name),
          );
        await runtime.run({
          file,
          signal: controller.signal,
          emit: (event) => {
            if (controller.signal.aborted || active.current !== controller)
              return;
            outputConsole[event.method](...event.data);
            onExecutionEvent?.(event);
          },
        });
        output = undefined as T;
      }
      if (!controller.signal.aborted && active.current === controller)
        setExecution({ status: "success", output });
    } catch (error) {
      if (!controller.signal.aborted && active.current === controller)
        setExecution({ status: "error", error });
    } finally {
      if (active.current === controller) active.current = null;
    }
  }

  const initialRun = useRef(run);
  useEffect(() => {
    if (!autoRun || !explicit) return;
    // Defer execution so StrictMode can cancel its initial effect replay.
    const timer = setTimeout(() => void initialRun.current(), 0);
    return () => clearTimeout(timer);
  }, [autoRun, explicit]);

  const editorFiles: MonacoFile[] = usageSource
    ? [
        {
          name: usageFileName,
          language: "typescript",
          value: usageSource,
          readOnly: true,
        },
        ...currentFiles,
      ]
    : currentFiles;
  const unchanged =
    currentFiles.length === initialFiles.length &&
    currentFiles.every(
      (file, index) =>
        file.name === initialFiles[index]?.name &&
        file.value === initialFiles[index]?.value,
    );
  // Monaco reads the overflow node only during construction.
  const host = options?.overflowWidgetsDomNode ?? overlayHost;
  const editor = host && (
    <MonacoEditorPanel
      files={editorFiles}
      activeFile={activeFile}
      onActiveFileChange={(name) => {
        setActiveFile(name);
        if (explicit) clear();
      }}
      height="100%"
      theme={theme}
      decorations={Object.fromEntries(
        editorFiles.map((file) => [
          file.name,
          [
            ...(decorations?.[file.name] ?? []),
            ...highlights
              .filter((range) => range.file === file.name)
              .map((range) => ({
                range: {
                  startLineNumber: range.startLine,
                  endLineNumber: range.endLine,
                  startColumn: range.startColumn ?? 1,
                  endColumn:
                    range.endColumn ??
                    (file.value.split(/\r\n|\r|\n/)[range.endLine - 1]
                      ?.length ?? 0) + 1,
                },
                options: {
                  isWholeLine:
                    range.startColumn === undefined &&
                    range.endColumn === undefined,
                  ...(range.startColumn === undefined &&
                  range.endColumn === undefined
                    ? {
                        className: ["mf-monaco-highlight-line", range.className]
                          .filter(Boolean)
                          .join(" "),
                        linesDecorationsClassName: "mf-monaco-highlight-gutter",
                      }
                    : {
                        inlineClassName: [
                          "mf-monaco-highlight-inline",
                          range.className,
                        ]
                          .filter(Boolean)
                          .join(" "),
                      }),
                },
              })),
          ],
        ]),
      )}
      onMount={(instance) => {
        // The model view is replaced on file switches. Its container persists.
        const node = instance.getContainerDomNode();
        if (node && host === overlayHost && !options?.fixedOverflowWidgets) {
          instance.onDidDispose(alignOverflowHost(node, host));
        }
      }}
      options={{
        // Fixed shadow menus escape the modal into Monaco's window container.
        fixedOverflowWidgets: false,
        useShadowDOM: true,
        automaticLayout: true,
        ...options,
        // A detached hover may be separated from its color swatch by other
        // editor content. Give the pointer time to reach the interactive widget.
        hover: {
          sticky: true,
          hidingDelay: 1000,
          ...options?.hover,
        },
        overflowWidgetsDomNode: host,
      }}
      showBreadcrumbs={showBreadcrumbs}
      renderBreadcrumbs={renderBreadcrumbs}
      tools={tools}
      onFileChange={(name, value) => {
        setCurrentFiles((current) =>
          current.map((file) =>
            file.name === name ? { ...file, value } : file,
          ),
        );
      }}
    />
  );
  const renderBuiltInConsole = (
    header: (context: ConsoleHeaderContext) => ReactNode,
  ) => (
    <Console
      messages={messages}
      addons={addons}
      onClear={clearMessages}
      header={header}
      showClearButton={false}
      outputLabel={outputLabel}
      className="mf-preview-code-editor-console"
    />
  );

  return (
    <dialog
      ref={workspaceDialog}
      open
      className="mf-preview-code-editor-dialog"
      role={expanded ? undefined : "presentation"}
      aria-label={expanded ? title : undefined}
      onCancel={(event) => {
        event.preventDefault();
        setExpanded(false);
      }}
    >
      <div
        ref={setOverlayHost}
        className="mf-preview-code-editor-overlay-host"
      />
      <Preview
        title={title}
        view={explicit ? "preview" : layout}
        onViewChange={setLayout}
        className={
          expanded
            ? "mf-preview-code-editor mf-preview-code-editor-expanded"
            : "mf-preview-code-editor"
        }
        resizable={resizable && !expanded}
        style={
          {
            ...(height === "auto"
              ? { "--mf-preview-code-editor-workspace-height": "auto" }
              : {
                  "--_mf-preview-code-editor-requested-height":
                    typeof height === "number" ? `${height}px` : height,
                }),
          } as CSSProperties
        }
        source={usageSource ?? currentFiles[0]?.value}
        outputLabel={outputLabel}
        showOutput={showOutput}
        onOutputChange={onOutputChange}
        onKeyDownCapture={(event) => {
          if (
            explicit &&
            (event.ctrlKey || event.metaKey) &&
            event.key === "Enter"
          ) {
            event.preventDefault();
            event.stopPropagation();
            void run();
          }
        }}
      >
        <PreviewHeader>
          <PreviewTitle>{title}</PreviewTitle>
          <PreviewActions>
            {!explicit && (
              <>
                <PreviewPaneToggle view="preview" />
                <PreviewPaneToggle view="code" />
                <PreviewSplitToggle />
                <PreviewSplitToggle direction="vertical" />
              </>
            )}
            <button
              type="button"
              className="mf-preview-action"
              ref={expandButton}
              aria-label={expanded ? "Restore workspace" : "Expand workspace"}
              title={expanded ? "Restore workspace" : "Expand workspace"}
              onClick={() => setExpanded(!expanded)}
            >
              {expanded ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
            </button>
            <button
              type="button"
              className="mf-preview-action"
              aria-label="Reset workspace layout"
              title="Reset workspace layout"
              onClick={(event) => {
                const frame =
                  event.currentTarget.closest<HTMLElement>(".mf-preview");
                frame?.style.removeProperty("width");
                frame?.style.removeProperty("height");
                setLayout(initialLayout);
                setExpanded(false);
                setLayoutReset((value) => value + 1);
              }}
            >
              <LayoutGrid size={15} aria-hidden="true" />
            </button>
            <PreviewOutputToggle />
            {explicit && (
              <button
                type="button"
                className="mf-preview-action mf-preview-code-editor-run"
                onClick={() => void run()}
              >
                <Play size={15} aria-hidden="true" />
                Run
              </button>
            )}
            {explicit && execution.status === "running" && (
              <button
                type="button"
                className="mf-preview-action"
                onClick={stop}
              >
                Stop
              </button>
            )}
            <button
              type="button"
              className="mf-preview-action"
              disabled={unchanged}
              onClick={() => {
                setCurrentFiles(initialFiles.map((file) => ({ ...file })));
                if (explicit) clear();
              }}
            >
              <RotateCcw size={15} aria-hidden="true" />
              Reset code
            </button>
          </PreviewActions>
        </PreviewHeader>
        {explicit ? (
          <PreviewContent asChild hidden={false}>
            <div className="mf-preview-code-editor-workspace mf-preview-code-editor-live">
              <LiveWorkspace
                resetVersion={layoutReset}
                layout="code"
                editor={editor}
                preview={null}
                initialDirection={direction}
                onClearOutput={renderOutput ? undefined : clearMessages}
                renderConsole={renderOutput ? undefined : renderBuiltInConsole}
                busy={execution.status === "running"}
              >
                <p role="status">
                  {execution.status === "running"
                    ? "Running…"
                    : execution.status === "stopped"
                      ? "Execution stopped"
                      : execution.status === "error"
                        ? "Execution failed"
                        : execution.status === "success"
                          ? "Run complete"
                          : "Ready to run"}
                </p>
                {renderOutput ? (
                  (
                    renderOutput as (
                      props: PreviewExecutionOutputProps<T>,
                    ) => ReactNode
                  )({ state: execution, clear })
                ) : (
                  <>
                    {execution.status === "error" && (
                      <p role="alert">{String(execution.error)}</p>
                    )}
                  </>
                )}
              </LiveWorkspace>
            </div>
          </PreviewContent>
        ) : (
          <PreviewContent asChild hidden={false}>
            <div className="mf-preview-code-editor-workspace mf-preview-code-editor-live">
              <LiveWorkspace
                resetVersion={layoutReset}
                layout={layout}
                verticalEditorSize={verticalEditorSize}
                editor={editor}
                preview={renderPreview?.(currentFiles, outputConsole)}
                onClearOutput={renderOutput ? undefined : clearMessages}
                renderConsole={renderOutput ? undefined : renderBuiltInConsole}
              >
                {renderOutput ? (renderOutput as () => ReactNode)() : null}
              </LiveWorkspace>
            </div>
          </PreviewContent>
        )}
      </Preview>
    </dialog>
  );
}

/** Keep the editor, preview and output mounted when switching workspace layouts. */
/** Workspace chrome belongs to moyaforge-ui; Console addons own output controls. */
function LiveWorkspace({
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
