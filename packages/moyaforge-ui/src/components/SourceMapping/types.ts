export interface SourceRange {
  file: string;
  startLine: number;
  endLine: number;
}

/** One-based inclusive line ranges; optional columns use an exclusive end. */
export interface SourceLocation extends SourceRange {
  startColumn?: number;
  endColumn?: number;
}

/** A prepared source snapshot. Adapters may parse asynchronously before returning it. */
export interface SourceMapper<Operation extends string> {
  readonly files: Readonly<Record<string, string>>;
  resolveHighlights(operations: readonly Operation[]): readonly SourceLocation[];
}

export interface SourceMappingAdapter<Operation extends string> {
  prepare(
    sources: Readonly<Record<string, string>>,
    operations: readonly Operation[],
  ): SourceMapper<Operation> | Promise<SourceMapper<Operation>>;
}
