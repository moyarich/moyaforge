export interface RunnerFile {
  name: string;
  language?: string;
  value: string;
  readOnly?: boolean;
}
export interface ExecutionEvent {
  method: "log" | "info" | "warn" | "error" | "debug";
  data: unknown[];
}
export interface RuntimeRequest {
  file: RunnerFile;
  signal: AbortSignal;
  emit: (event: ExecutionEvent) => void;
}
export interface CodeRuntime {
  languages: readonly string[];
  run(request: RuntimeRequest): Promise<void>;
}
export function resolveRuntime(
  file: RunnerFile,
  runtimes: readonly CodeRuntime[],
) {
  const extension = file.name.split(".").at(-1)?.toLowerCase();
  const language =
    file.language?.toLowerCase() ??
    (
      {
        js: "javascript",
        mjs: "javascript",
        ts: "typescript",
        py: "python",
      } as Record<string, string>
    )[extension ?? ""];
  return runtimes.find((runtime) => runtime.languages.includes(language ?? ""));
}
