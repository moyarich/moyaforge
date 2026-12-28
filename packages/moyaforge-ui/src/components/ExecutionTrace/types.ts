import type { SourceReference } from "../SourceBindings/types.js";

/** Optional convenience shape; execution context is owned by the consumer or debugger. */
export interface TraceFrame<
  State,
  Key extends string = string,
  Context = unknown,
> {
  id: string;
  state: State;
  references: readonly SourceReference<Key>[];
  context?: Context;
}
