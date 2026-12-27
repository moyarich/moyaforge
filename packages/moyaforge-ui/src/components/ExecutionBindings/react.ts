import { useEffect, useMemo, useSyncExternalStore } from "react";
import { createExecutionFrameBindings, type ExecutionBindingsOptions } from "./execution.js";
import type { BindingResult } from "./bindings.js";

/**
 * Optional React adapter. The visualizer itself only needs ordinary props.
 * Keep binding definitions stable (e.g. module-level or useMemo) to avoid
 * recreating the headless adapter on unrelated renders.
 */
export function useExecutionFrameBindings<T>(options: ExecutionBindingsOptions<T>): BindingResult<T> {
  const store = useMemo(
    () => createExecutionFrameBindings<T>(options),
    [
      options.controller,
      options.bindings,
      options.registry,
      options.context,
      options.expressionProvider,
      options.validate,
    ],
  );
  useEffect(() => () => store.dispose(), [store]);
  return useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
}
