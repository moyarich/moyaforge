/** One-based inclusive lines and optional one-based, exclusive-end columns. */
export interface SourceRange {
  file: string;
  startLine: number;
  endLine: number;
  startColumn?: number;
  endColumn?: number;
}

export interface SourceBinding<Key extends string = string> {
  key: Key;
  ranges: readonly SourceRange[];
}

/** Prepared source snapshot with semantic range lookup. */
export interface SourceIndex<Key extends string = string> {
  readonly files: Readonly<Record<string, string>>;
  readonly bindings: readonly SourceBinding<Key>[];
  resolveRanges(keys: readonly Key[]): readonly SourceRange[];
}

/** Extract or obtain bindings using any source analysis strategy. */
export interface SourceIndexProvider<Key extends string = string> {
  prepare(
    files: Readonly<Record<string, string>>,
    keys: readonly Key[],
  ): SourceIndex<Key> | Promise<SourceIndex<Key>>;
}
