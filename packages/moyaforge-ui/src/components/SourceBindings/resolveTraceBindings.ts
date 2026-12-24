import type { SourceBinding, SourceIndex, SourceRange } from "./types.js";

export interface ResolvedTraceBindings<Key extends string, Metadata = unknown> {
  readonly bindings: readonly SourceBinding<Key, Metadata>[];
  readonly ranges: readonly SourceRange[];
}

/** Resolve consumer-owned frames without interpreting their execution state. */
export function resolveTraceBindings<Key extends string, Metadata, Frame extends object>(
  trace: readonly Frame[],
  index: SourceIndex<Key, Metadata>,
  selectKeys: (frame: Frame) => readonly Key[],
): (Frame & ResolvedTraceBindings<Key, Metadata>)[] {
  return trace.map(frame => {
    const keys = [...new Set(selectKeys(frame))];
    const ranges = index.resolveRanges(keys);
    const bindings = keys.flatMap(key => index.getBindings(key));
    return { ...frame, bindings, ranges };
  });
}
