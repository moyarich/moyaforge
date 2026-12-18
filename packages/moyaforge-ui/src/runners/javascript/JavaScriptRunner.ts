import type { CodeRuntime } from "../types.js";

/** QuickJS has no ambient browser APIs. Each execution owns a bounded VM. */
export const javascriptRunner: CodeRuntime = {
  languages: ["javascript", "js", "mjs"],
  async run({ file, signal, emit }) {
    if (signal.aborted)
      throw new DOMException("Execution stopped", "AbortError");
    const { getQuickJS } = await import("quickjs-emscripten");
    const QuickJS = await getQuickJS();
    if (signal.aborted)
      throw new DOMException("Execution stopped", "AbortError");
    const runtime = QuickJS.newRuntime();
    runtime.setMemoryLimit(32 * 1024 * 1024);
    runtime.setMaxStackSize(512 * 1024);
    const deadline = Date.now() + 1000;
    runtime.setInterruptHandler(() => signal.aborted || Date.now() >= deadline);
    const vm = runtime.newContext();
    let count = 0;
    try {
      const consoleObject = vm.newObject();
      try {
        for (const method of [
          "log",
          "info",
          "warn",
          "error",
          "debug",
        ] as const) {
          const fn = vm.newFunction(method, (...args) => {
            if (++count <= 500) {
              emit({
                method,
                data: args.map((arg) => {
                  try {
                    return vm.dump(arg);
                  } catch {
                    return "[Unserializable value]";
                  }
                }),
              });
            }
          });
          try {
            vm.setProp(consoleObject, method, fn);
          } finally {
            fn.dispose();
          }
        }
        vm.setProp(vm.global, "console", consoleObject);
      } finally {
        consoleObject.dispose();
      }
      const result = vm.evalCode(file.value, file.name);
      if (result.error) {
        try {
          throw new Error(
            String(vm.dump(result.error)?.message ?? vm.dump(result.error)),
          );
        } finally {
          result.error.dispose();
        }
      }
      result.value.dispose();
      const jobs = runtime.executePendingJobs(1000);
      if (jobs.error) {
        try {
          throw new Error(
            String(vm.dump(jobs.error)?.message ?? vm.dump(jobs.error)),
          );
        } finally {
          jobs.error.dispose();
        }
      }
      if (signal.aborted)
        throw new DOMException("Execution stopped", "AbortError");
      if (Date.now() >= deadline)
        throw new Error("Execution time limit exceeded");
    } finally {
      vm.dispose();
      runtime.dispose();
    }
  },
};
