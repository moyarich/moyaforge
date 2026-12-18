import type { CodeRuntime } from "./types.js";

export const defaultRuntimes: readonly CodeRuntime[] = [
  {
    languages: ["javascript", "js", "mjs"],
    async run(request) {
      const { javascriptRunner } = await import("./javascript/index.js");
      await javascriptRunner.run(request);
    },
  },
  {
    languages: ["typescript", "ts"],
    async run(request) {
      const { typescriptRunner } = await import("./typescript/index.js");
      await typescriptRunner.run(request);
    },
  },
  {
    languages: ["python", "py"],
    async run(request) {
      const { createPythonRunner } = await import("./python/index.js");
      const indexURL = "https://cdn.jsdelivr.net/pyodide/v0.27.7/full/";
      await createPythonRunner({
        indexURL,
        moduleURL: indexURL + "pyodide.mjs",
      }).run(request);
    },
  },
];
