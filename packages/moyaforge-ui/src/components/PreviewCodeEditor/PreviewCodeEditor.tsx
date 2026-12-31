import { alignOverflowHost } from "./alignOverflowHost.js";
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

import { EditorPanel, type EditorPanelFile, type EditorPanelRenderProps } from "../EditorPanel/index.js";

export interface PreviewEditorFile extends EditorPanelFile {
  language?: string;
}
type MonacoFile = PreviewEditorFile;
export interface PreviewEditorRenderProps extends EditorPanelRenderProps<PreviewEditorFile> {
  theme?: string;
  options?: Record<string, unknown>;
  decorations?: Record<string, readonly unknown[]>;
  overflowHost: HTMLElement;
  /** Align absolute editor widgets with the source pane until disposal. */
  onMount: (editor: {
    getContainerDomNode(): HTMLElement;
    onDidDispose(listener: () => void): unknown;
  }) => void;
}


import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type CSSProperties,
} from "react";
import {
  Play,
  RotateCcw,
  Maximize2,
  Minimize2,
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
  PreviewOutputToggle,
} from "../Preview/index.js";
import { defaultRuntimes } from "../../runners/defaultRuntimes.js";
import { useRuntimeRegistry } from "../RuntimeProvider/index.js";
import {
  resolveRuntime,
  type CodeRuntime,
  type ExecutionEvent,
} from "../../runners/types.js";


import { LiveWorkspace } from "./LiveWorkspace.js";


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
  options?: Record<string, unknown>;
  /** Controlled decorations keyed by file name. */
  decorations?: Record<string, readonly unknown[]>;
  /** Host-provided editor; defaults to a native text editor. */
  renderEditor?: (props: PreviewEditorRenderProps) => ReactNode;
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
  renderEditor,
  outputLabel = renderOutput ? "Output" : "Console",
  autoRun = false,
  showOutput,
  onOutputChange,
}: PreviewCodeEditorProps<T>) {
  const [layout, setLayout] = useState<View>(initialLayout);
  const [expanded, setExpanded] = useState(false);
  const workspaceDialog = useRef<HTMLDialogElement>(null);
  const [overlayHost, setOverlayHost] = useState<HTMLDivElement | null>(null);
  useLayoutEffect(() => {
    const dialog = workspaceDialog.current;
    if (!dialog) return;
    // Monaco deep-clones editor options. A React-managed host carries circular
    // references, so give Monaco a plain DOM node inside the workspace.
    const host = dialog.ownerDocument.createElement("div");
    host.className = "mf-preview-code-editor-overlay-host";
    dialog.prepend(host);
    setOverlayHost(host);
    return () => host.remove();
  }, []);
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
  const editor = overlayHost && (
    <EditorPanel
      files={editorFiles}
      activeFile={activeFile}
      onActiveFileChange={(name) => {
        setActiveFile(name);
        if (explicit) clear();
      }}
      showBreadcrumbs={showBreadcrumbs}
      renderBreadcrumbs={renderBreadcrumbs}
      tools={tools}
      onFileChange={(name, value) => {
        setCurrentFiles((current) =>
          current.map((file) => file.name === name ? { ...file, value } : file),
        );
      }}
      renderEditor={(state) => renderEditor ? renderEditor({
        ...state,
        theme,
        overflowHost: overlayHost,
        onMount(editor) {
          if (!options?.fixedOverflowWidgets) {
            editor.onDidDispose(
              alignOverflowHost(editor.getContainerDomNode(), overlayHost),
            );
          }
        },
        options: {
          fixedOverflowWidgets: false,
          useShadowDOM: true,
          automaticLayout: true,
          ...options,
          hover: {
            sticky: true,
            hidingDelay: 1000,
            ...(typeof options?.hover === "object" ? options.hover : {}),
          },
        },
        decorations: Object.fromEntries(editorFiles.map(file => [file.name, [
          ...(decorations?.[file.name] ?? []),
          ...highlights.filter(range => range.file === file.name).map(range => ({
            range: { startLineNumber: range.startLine, endLineNumber: range.endLine, startColumn: range.startColumn ?? 1, endColumn: range.endColumn ?? 1 },
            options: { isWholeLine: range.startColumn === undefined && range.endColumn === undefined, className: range.className ?? "mf-monaco-highlight-line" },
          })),
        ]])) ,
      }) : (
        <textarea
          aria-label={state.activeFile.name}
          value={state.activeFile.value}
          readOnly={state.readOnly || state.activeFile.readOnly}
          onChange={(event) => state.onFileChange(state.activeFile.name, event.target.value)}
          spellCheck={false}
          style={{ width: "100%", height: "100%", minHeight: 120, fontFamily: "monospace", resize: "none" }}
        />
      )}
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
