import type { Diagnostic } from "./types.js";
import { formatTerminalDiagnostic } from "./formatters/terminal.js";

export class DiagnosticCollector {
  private readonly entries: Diagnostic[] = [];

  /** Append a diagnostic in discovery order. */
  add(diagnostic: Diagnostic): void {
    this.entries.push(diagnostic);
  }

  /** Return a snapshot of collected diagnostics without exposing the mutable backing array. */
  get diagnostics(): readonly Diagnostic[] {
    return [...this.entries];
  }

  /** Count entries with error severity. */
  get errorCount(): number {
    return this.entries.filter(entry => entry.severity === "error").length;
  }

  /** Count entries with warning severity. */
  get warningCount(): number {
    return this.entries.length - this.errorCount;
  }

  /** Throw an aggregate diagnostic error if at least one error was collected. */
  throwIfErrors(): void {
    if (this.errorCount) throw new MdxDiagnosticsError(this.diagnostics);
  }
}

export class MdxDiagnosticsError extends Error {
  /** Summarize error, affected-file and warning counts and include each formatted diagnostic. */
  constructor(public readonly diagnostics: readonly Diagnostic[]) {
    const errors = diagnostics.filter(item => item.severity === "error").length;
    const files = new Set(diagnostics.filter(item => item.severity === "error").map(item => item.location.file)).size;
    super(`${errors} error(s) in ${files} file(s), ${diagnostics.length - errors} warning(s)\n\n${diagnostics.map(formatTerminalDiagnostic).join("\n\n")}`);
    this.name = "MdxDiagnosticsError";
  }
}
