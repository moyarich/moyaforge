import { useEditorTheme } from "../../hooks/useEditorTheme.js";
import { useEffect, useId, useRef } from "react";
import type { Uri, IDisposable } from "monaco-editor";
import type { EditorProps, OnMount } from "@monaco-editor/react";
import {
  MonacoFileSession,
  type MonacoFileSessionProps,
} from "../MonacoFileSession/MonacoFileSession.js";
import type { MonacoFileDecorations } from "./decorations.js";
import { ReactMonacoSourceEditor } from "./ReactMonacoSourceEditor.js";

/**
 * Multi-file workspace props combined with native React Monaco editor options.
 * The workspace owns model paths, content, language and model disposal.
 */
export interface MonacoEditorReactProps
  extends
    Omit<MonacoFileSessionProps, "renderEditor">,
    Omit<
      EditorProps,
      | "value"
      | "defaultValue"
      | "path"
      | "defaultPath"
      | "language"
      | "defaultLanguage"
      | "keepCurrentModel"
    > {
  /** Controlled decorations keyed by file name. */
  decorations?: MonacoFileDecorations;
}

/**
 * Render a multi-file React Monaco editor with independent models and local drafts.
 * Configure the host's Monaco runtime before mounting. The consumer owns
 * persistence through file-change callbacks; models are disposed on unmount.
 * @param props - Workspace files, active file, change callbacks and native editor settings.
 * @throws If multiple files resolve to the same normalized model path.
 */
export function MonacoEditorReact({
  height = 320,
  width = "100%",
  theme,
  options,
  loading,
  beforeMount,
  onMount,
  onChange: onEditorChange,
  files,
  decorations,
  activeFile,
  onFileChange,
  readOnly: sessionReadOnly,
  className,
  ...editorProps
}: MonacoEditorReactProps) {
  const id = useId();
  if (
    new Set(files.map((file) => (file.path ?? file.name).replaceAll("\\", "/")))
      .size !== files.length
  )
    throw new Error("Monaco model paths must be unique within a workspace.");
  const prefix = `inmemory://moyaforge/${encodeURIComponent(id)}/`;
  const root = useRef<HTMLDivElement>(null);
  const runtime = useRef<Parameters<OnMount>[1] | null>(null);
  const mountedEditor = useRef<Parameters<OnMount>[0] | null>(null);
  const references = useRef(
    new Map<string, Promise<IDisposable | undefined>>(),
  );
  const automaticTheme = useEditorTheme(root, theme ?? options?.theme);
  useEffect(
    () => () => {
      // Let the child editor detach before disposing all owned models, including
      // inactive tabs. Disposing a model still attached to an editor cancels work.
      const monaco = runtime.current;
      const retained = references.current;
      references.current = new Map();
      queueMicrotask(() => {
        for (const reference of retained.values())
          void reference.then((handle) => handle?.dispose());
        for (const model of monaco?.editor.getModels() ?? [])
          if (
            model.uri.toString().startsWith(prefix) &&
            !retained.has(model.uri.toString()) &&
            !model.isDisposed()
          )
            model.dispose();
      });
    },
    [prefix],
  );
  return (
    <div
      ref={root}
      data-moyaforge-monaco-workspace=""
      style={{ width, minWidth: 0 }}
    >
      <MonacoFileSession
        files={files}
        activeFile={activeFile}
        onFileChange={onFileChange}
        className={className}
        readOnly={sessionReadOnly ?? options?.readOnly ?? false}
        renderEditor={({ file, value, onChange, readOnly }) => {
          const modelPath =
            prefix +
            (file.path ?? file.name)
              .replaceAll("\\", "/")
              .split("/")
              .map(encodeURIComponent)
              .join("/");

          return (
            <ReactMonacoSourceEditor
              {...editorProps}
              path={modelPath}
              decorations={decorations?.[file.name]}
              language={file.language}
              value={value}
              height={height}
              keepCurrentModel
              theme={theme ?? automaticTheme}
              loading={loading}
              beforeMount={beforeMount}
              onMount={(editor, monaco) => {
                runtime.current = monaco;
                mountedEditor.current = editor;
                // VS Code releases temporary definition references on modifier
                // hover. Keep each visited tab alive until the workspace closes.
                const api = monaco.editor as {
                  createModelReference?: (uri: Uri) => Promise<IDisposable>;
                };
                const retainModel = () => {
                  const model = editor.getModel();
                  const key = model?.uri.toString();
                  const owned = references.current;
                  if (
                    !model ||
                    !key?.startsWith(prefix) ||
                    owned.has(key) ||
                    !api.createModelReference
                  )
                    return;
                  owned.set(
                    key,
                    api.createModelReference(model.uri).catch((error) => {
                      owned.delete(key);
                      if (owned !== references.current) model.dispose();
                      else
                        console.error("Could not retain Monaco model", error);
                      return undefined;
                    }),
                  );
                };
                retainModel();
                editor.onDidChangeModel(retainModel);
                onMount?.(editor, monaco);
              }}
              onChange={(next, event) => {
                // The wrapper can notify the previous listener while switching models.
                const model = mountedEditor.current?.getModel();
                if (
                  model &&
                  model.uri.toString() !==
                    runtime.current?.Uri.parse(modelPath).toString()
                )
                  return;
                if (next !== undefined && !readOnly) onChange(next);
                onEditorChange?.(next, event);
              }}
              options={{
                fixedOverflowWidgets: true,
                ...options,
                readOnly,
                domReadOnly: readOnly,
              }}
            />
          );
        }}
      />
    </div>
  );
}
