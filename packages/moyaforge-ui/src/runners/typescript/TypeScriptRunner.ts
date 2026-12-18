import type { CodeRuntime } from "../types.js";
import { javascriptRunner } from "../javascript/index.js";

export const typescriptRunner: CodeRuntime = {
  languages: ["typescript", "ts"],
  async run(request) {
    if (request.signal.aborted)
      throw new DOMException("Execution stopped", "AbortError");
    const { transform } = await import("sucrase");
    const { code } = transform(request.file.value, {
      transforms: ["typescript"],
      disableESTransforms: true,
      filePath: request.file.name,
    });
    await javascriptRunner.run({
      ...request,
      file: { ...request.file, language: "javascript", value: code },
    });
  },
};
