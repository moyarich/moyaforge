import { EditorPanel, type EditorPanelFile, type EditorPanelProps } from "../EditorPanel/index.js";

/** Host-owned editor implementation and UI-owned file controls. */
export type TypeFoxEditorPanelProps<File extends EditorPanelFile = EditorPanelFile> = EditorPanelProps<File>;

/** Embed an injected editor runtime without importing its implementation. */
export function TypeFoxEditorPanel<File extends EditorPanelFile>(props: TypeFoxEditorPanelProps<File>) {
  return <EditorPanel {...props} />;
}
