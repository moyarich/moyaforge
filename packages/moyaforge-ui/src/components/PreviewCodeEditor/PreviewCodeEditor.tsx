import "./PreviewCodeEditor.css";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Play, RotateCcw } from "lucide-react";
import {
  Preview,
  PreviewActions,
  PreviewCodeToggle,
  PreviewContent,
  PreviewHeader,
  PreviewSource,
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
import { usePreview } from "../Preview/PreviewContext.js";
import { MonacoEditorPanel } from "../MonacoEditorPanel/index.js";
import type {
  MonacoEditorReactProps,
  MonacoFile,
} from "@moyarich/moyaforge-monaco/components/MonacoEditorReact";

import {
  ResizablePanelGroup,
  ResizablePanel,
  ResizableHandle,
} from "../ResizablePanel/index.js";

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
  height?: number | string;
  options?: MonacoEditorReactProps["options"];
  tools?: ReactNode;
  runtimes?: readonly CodeRuntime[];
  onExecutionEvent?: (event: ExecutionEvent) => void;
  outputLabel?: string;
  defaultOutputOpen?: boolean;
  showBreadcrumbs?: boolean;
  renderBreadcrumbs?: (file: MonacoFile) => ReactNode;
}

/** Choose either live renderPreview mode or explicit runSource and renderOutput mode. */
export type PreviewCodeEditorProps<T = unknown> = PreviewCodeEditorBaseProps &
  (
    | {
        renderPreview: (files: readonly MonacoFile[]) => ReactNode;
        runSource?: never;
        renderOutput?: () => ReactNode;
        direction?: never;
      }
    | {
        renderPreview?: never;
        runSource: (
          files: readonly MonacoFile[],
          signal: AbortSignal,
        ) => T | Promise<T>;
        renderOutput: (props: PreviewExecutionOutputProps<T>) => ReactNode;
        direction?: "horizontal" | "vertical";
      }
    | {
        renderPreview?: never;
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
  usageSource,
  usageFileName = "PreviewCodeEditor.tsx",
  height = 320,
  options,
  tools,
  showBreadcrumbs = false,
  renderBreadcrumbs,
  outputLabel = renderPreview ? "Output" : "Console",
  defaultOutputOpen = true,
}: PreviewCodeEditorProps<T>) {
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
  const [messages, setMessages] = useState<ExecutionEvent[]>([]);
  const explicit = !renderPreview;
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);

  function clear() {
    active.current?.abort();
    active.current = null;
    setExecution({ status: "idle" });
    setMessages([]);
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
    setMessages([]);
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
            setMessages((previous) => [...previous, event]);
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
  const editor = (
    <MonacoEditorPanel
      files={editorFiles}
      activeFile={activeFile}
      onActiveFileChange={(name) => {
        setActiveFile(name);
        if (explicit) clear();
      }}
      height={height}
      options={{ fixedOverflowWidgets: true, ...options }}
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
  return (
    <Preview
      title={title}
      source={usageSource ?? currentFiles[0]?.value}
      outputLabel={outputLabel}
      defaultOutputOpen={defaultOutputOpen}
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
          {!explicit && <PreviewCodeToggle />}
          {(explicit || renderOutput) && <PreviewOutputToggle />}
          {explicit && (
            <button
              type="button"
              className="mf-preview-action"
              onClick={() => void run()}
            >
              <Play size={15} aria-hidden="true" />
              Run
            </button>
          )}
          {explicit && execution.status === "running" && (
            <button type="button" className="mf-preview-action" onClick={stop}>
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
        <PreviewContent asChild>
          <div className="mf-preview-code-editor-workspace">
            <ExecutionWorkspace direction={direction} editor={editor}>
              <PreviewOutput
                className="mf-preview-code-editor-output"
                aria-busy={execution.status === "running"}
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
                  <div role="log" aria-label="Execution logs">
                    {messages.map((message, index) => (
                      <pre key={index}>
                        {message.method}:{" "}
                        {message.data
                          .map((value) => {
                            if (typeof value === "string") return value;
                            try {
                              return JSON.stringify(value) ?? String(value);
                            } catch {
                              return String(value);
                            }
                          })
                          .join(" ")}
                      </pre>
                    ))}
                    {execution.status === "error" && (
                      <p role="alert">{String(execution.error)}</p>
                    )}
                    <button type="button" onClick={clear}>
                      Clear logs
                    </button>
                  </div>
                )}
              </PreviewOutput>
            </ExecutionWorkspace>
          </div>
        </PreviewContent>
      ) : (
        <PreviewContent asChild>
          <div className="mf-preview-code-editor-stage">
            {renderPreview?.(currentFiles)}
          </div>
        </PreviewContent>
      )}
      {!explicit && (
        <PreviewSource asChild>
          <div className="mf-preview-code-editor-source">{editor}</div>
        </PreviewSource>
      )}
      {!explicit && renderOutput && (
        <PreviewOutput>{(renderOutput as () => ReactNode)()}</PreviewOutput>
      )}
    </Preview>
  );
}

/** Keep both panes mounted while the output is collapsed. */
function ExecutionWorkspace({
  direction,
  editor,
  children,
}: {
  direction: "horizontal" | "vertical";
  editor: ReactNode;
  children: ReactNode;
}) {
  const { outputOpen } = usePreview();
  return (
    <ResizablePanelGroup direction={direction}>
      <ResizablePanel defaultSize={55} minSize={20}>
        <div className="mf-preview-code-editor-source">{editor}</div>
      </ResizablePanel>
      <ResizableHandle
        aria-label="Resize source and output"
        hidden={!outputOpen}
      />
      <ResizablePanel defaultSize={45} minSize={20} hidden={!outputOpen}>
        {children}
      </ResizablePanel>
    </ResizablePanelGroup>
  );
}
