import { EditorPanel, type EditorPanelFile, type EditorPanelProps } from "../EditorPanel/index.js";

/** Host-owned editor implementation and UI-owned file controls. */
export type MonacoEditorPanelProps<File extends EditorPanelFile = EditorPanelFile> = EditorPanelProps<File>;

/** Embed an injected editor runtime without importing its implementation. */
export function MonacoEditorPanel<File extends EditorPanelFile>(props: MonacoEditorPanelProps<File>) {
  return <EditorPanel {...props} />;
}
