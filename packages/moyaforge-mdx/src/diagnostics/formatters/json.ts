import type { Diagnostic } from "../types.js";

/** Serialize structured diagnostics as formatted JSON. */
export function formatJsonDiagnostics(diagnostics: readonly Diagnostic[]): string {
  return JSON.stringify(diagnostics, null, 2);
}
