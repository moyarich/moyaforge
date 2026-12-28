import {
  instrumentTypeScript,
  type InstrumentTypeScriptOptions,
} from "./index.js";
import {
  createExecution,
  createExecutionFrameBindings,
  type ExecutionOptions,
  type ExecutionBindingsOptions,
} from "../ExecutionBindings/index.js";

export interface SourceExecutionOptions<T> extends InstrumentTypeScriptOptions {
  readonly execution?: ExecutionOptions;
  /** Host compiles and runs the instrumented source; this library does not sandbox it. */
  readonly run: (
    code: string,
    runtime: ReturnType<typeof createExecution>,
  ) => T | Promise<T>;
}

/** Compose instrumentation and recording without prescribing a compiler or execution host. */
export async function recordSourceExecution<T>(
  options: SourceExecutionOptions<T>,
) {
  const instrumented = instrumentTypeScript(options);
  const execution = createExecution({
    ...options.execution,
    capture: { opaqueValues: true, ...options.execution?.capture },
  });
  try {
    const result = await options.run(instrumented.code, execution);
    return {
      result,
      instrumented,
      execution,
      bind<P>(bindings: Omit<ExecutionBindingsOptions<P>, "controller">) {
        return createExecutionFrameBindings<P>({
          registry: options.execution?.registry,
          expressionProvider: options.execution?.expressionProvider,
          ...bindings,
          controller: execution.controller,
        });
      },
    };
  } catch (error) {
    execution.dispose();
    throw error;
  }
}
