import type { editor, IRange } from "monaco-editor";
import type { MonacoFileDecorations } from "./decorations.js";

/** Structural source coordinates; compatible with source bindings and normalized debugger locations. */
export interface MonacoSourceRange {
  file: string;
  startLine: number;
  endLine: number;
  startColumn?: number;
  endColumn?: number;
}

export interface MonacoSourceAnnotation {
  ranges: readonly MonacoSourceRange[];
  options?: editor.IModelDecorationOptions;
}

/** Convert source locations into native Monaco decorations without owning execution state. */
export function createSourceDecorations(
  annotations: readonly MonacoSourceAnnotation[],
  defaults: editor.IModelDecorationOptions = {},
): MonacoFileDecorations {
  const files: Record<string, editor.IModelDeltaDecoration[]> = Object.create(null);
  for (const annotation of annotations) {
    for (const source of annotation.ranges) {
      const wholeLine = source.startColumn === undefined && source.endColumn === undefined;
      const range: IRange = {
        startLineNumber: source.startLine,
        endLineNumber: source.endLine,
        startColumn: source.startColumn ?? 1,
        endColumn: source.endColumn ?? Number.MAX_SAFE_INTEGER,
      };
      const options: editor.IModelDecorationOptions = {
        description: "source-annotation",
        ...(wholeLine ? { isWholeLine: true, className: "mf-monaco-highlight-line" } : { inlineClassName: "mf-monaco-highlight-inline" }),
        ...defaults,
        ...annotation.options,
      };
      (files[source.file] ??= []).push({ range, options });
    }
  }
  return files;
}
