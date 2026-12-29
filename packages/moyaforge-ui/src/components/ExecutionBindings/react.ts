import { useMemo, useSyncExternalStore } from "react";
import {
  createExecutionFrameBindings,
  type ExecutionBindingsOptions,
} from "./execution.js";
import type { BindingResult } from "./bindings.js";

/**
 * Optional React adapter. The visualizer itself only needs ordinary props.
 * Keep binding definitions stable (e.g. module-level or useMemo) to avoid
 * recreating the headless adapter on unrelated renders.
 */
/**
 * Subscribe to projected execution-frame props in a React component.
 * The selected playback frame drives updates; the hook does not execute algorithms.
 *
 * @param options - Controller, binding definition and optional projection settings.
 * @returns Current binding result, including ready props or an evaluation error.
 * @see createExecutionFrameBindings
 */
export function useExecutionFrameBindings<T>(
  options: ExecutionBindingsOptions<T>,
): BindingResult<T> {
  const store = useMemo(
    () => createExecutionFrameBindings<T>({ ...options, lazy: true }),
    [
      options.controller,
      options.bindings,
      options.registry,
      options.context,
      options.expressionProvider,
      options.validate,
    ],
  );
  return useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    store.getSnapshot,
  );
}
