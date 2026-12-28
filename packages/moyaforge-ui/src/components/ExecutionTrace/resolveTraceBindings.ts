import type {
  SourceBinding,
  SourceIndex,
  SourceRange,
  SourceReference,
} from "../SourceBindings/types.js";

export interface ResolvedTraceBindings<Key extends string, Metadata = unknown> {
  readonly bindings: readonly SourceBinding<Key, Metadata>[];
  readonly ranges: readonly SourceRange[];
}

/** Resolve consumer-owned frames without interpreting their execution state. */
export function resolveTraceBindings<
  Key extends string,
  Metadata,
  Frame extends object,
>(
  trace: readonly Frame[],
  index: SourceIndex<Key, Metadata>,
  selectKeys: (frame: Frame) => readonly SourceReference<Key>[],
): (Frame & ResolvedTraceBindings<Key, Metadata>)[] {
  return trace.map((frame) => {
    const { ranges, bindings } = index.resolveReferences(selectKeys(frame));
    return { ...frame, bindings, ranges };
  });
}
