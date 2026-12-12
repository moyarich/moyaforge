import type { CodeRuntime } from "../types.js";
import { javascriptRunner } from "../javascript/index.js";

export const typescriptRunner: CodeRuntime = {
  languages: ["typescript", "ts"],
  async run(request) {
    const ts = await import("typescript");
    const result = ts.transpileModule(request.file.value, {
      fileName: request.file.name,
      reportDiagnostics: true,
      compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.None },
    });
    const errors = result.diagnostics?.filter(d => d.category === ts.DiagnosticCategory.Error) ?? [];
    if (errors.length) throw new Error(errors.map(d => ts.flattenDiagnosticMessageText(d.messageText, "\n")).join("\n"));
    await javascriptRunner.run({ ...request, file: { ...request.file, language: "javascript", value: result.outputText } });
  },
};
