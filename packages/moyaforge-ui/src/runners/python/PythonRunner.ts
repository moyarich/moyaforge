import type { CodeRuntime, ExecutionEvent } from "../types.js";
import { pythonWorkerSource } from "./python-worker-source.js";

export interface PythonRunnerOptions {
  /** URL of a trusted, matching Pyodide ES module distribution. */
  moduleURL: string;
  /** URL of the distribution directory, including trailing slash. */
  indexURL: string;
  timeoutMs?: number;
}

/**
 * Execute Python in a fresh worker on each run. Configure a dedicated isolated
 * origin for untrusted programs: Pyodide's JavaScript bridge is not a sandbox.
 */
export function createPythonRunner(options: PythonRunnerOptions): CodeRuntime {
  return {
    languages: ["python", "py"],
    run({ file, signal, emit }) {
      return new Promise<void>((resolve, reject) => {
        if (signal.aborted) {
          reject(new DOMException("Execution stopped", "AbortError"));
          return;
        }
        const url = URL.createObjectURL(
          new Blob([pythonWorkerSource], { type: "text/javascript" }),
        );
        let worker: Worker;
        try {
          worker = new Worker(url, { type: "module" });
        } finally {
          URL.revokeObjectURL(url);
        }
        let settled = false;
        let messages = 0;
        const finish = (error?: Error) => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          signal.removeEventListener("abort", abort);
          worker.terminate();
          if (error) reject(error);
          else resolve();
        };
        const abort = () =>
          finish(new DOMException("Execution stopped", "AbortError"));
        const timer = setTimeout(
          () => finish(new Error("Python execution time limit exceeded")),
          options.timeoutMs ?? 30000,
        );
        signal.addEventListener("abort", abort, { once: true });
        worker.onmessage = ({
          data,
        }: MessageEvent<{
          event?: ExecutionEvent;
          done?: boolean;
          error?: string;
        }>) => {
          if (data.event && ++messages <= 500) emit(data.event);
          if (data.error !== undefined) finish(new Error(data.error));
          else if (data.done) finish();
        };
        worker.onerror = (event) =>
          finish(new Error(event.message || "Python worker failed"));
        worker.postMessage({
          source: file.value,
          moduleURL: options.moduleURL,
          indexURL: options.indexURL,
        });
      });
    },
  };
}
