import type { editor } from "monaco-editor";

/** Native Monaco decorations grouped by workspace file name. Coordinates are 1-based. */
export type MonacoFileDecorations = Readonly<
  Record<string, readonly editor.IModelDeltaDecoration[]>
>;

/** Own an isolated decoration collection without modifying other editor decorations. */
export function createEditorDecorations(instance: editor.ICodeEditor) {
  const collection = instance.createDecorationsCollection();
  return {
    set(decorations: readonly editor.IModelDeltaDecoration[]) {
      collection.set([...decorations]);
    },
    clear() {
      collection.clear();
    },
  };
}
