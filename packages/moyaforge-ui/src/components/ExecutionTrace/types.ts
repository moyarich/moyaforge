import type { SourceReference } from "../SourceBindings/types.js";

export interface ExecutionContext {
  invocationId?: string;
  parentInvocationId?: string;
  threadId?: string;
  depth?: number;
}
export interface TraceFrame<State, Key extends string = string> {
  id: string;
  state: State;
  references: readonly SourceReference<Key>[];
  context?: ExecutionContext;
}
