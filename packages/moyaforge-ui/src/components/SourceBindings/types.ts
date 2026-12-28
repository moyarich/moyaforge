/** One-based inclusive lines and optional one-based, exclusive-end columns. */
export interface SourceRange {
  file: string;
  startLine: number;
  endLine: number;
  startColumn?: number;
  endColumn?: number;
}

export interface SourceBinding<
  Key extends string = string,
  Metadata = unknown,
> {
  key: Key;
  id?: string;
  metadata?: Metadata;
  ranges: readonly SourceRange[];
}

export interface SourceBindingReference<Key extends string = string> {
  key: Key;
  file?: string;
  bindingId?: string;
}
export type SourceReference<Key extends string = string> =
  Key | SourceBindingReference<Key>;
export interface ResolvedSourceReferences<Key extends string, Metadata> {
  readonly bindings: readonly SourceBinding<Key, Metadata>[];
  readonly ranges: readonly SourceRange[];
}

/** Prepared source snapshot with semantic range lookup. */
export interface SourceIndex<Key extends string = string, Metadata = unknown> {
  readonly files: Readonly<Record<string, string>>;
  readonly bindings: readonly SourceBinding<Key, Metadata>[];
  getBindings(key: Key): readonly SourceBinding<Key, Metadata>[];
  resolveRanges(keys: readonly Key[]): readonly SourceRange[];
  resolveReferences(
    references: readonly SourceReference<Key>[],
  ): ResolvedSourceReferences<Key, Metadata>;
}

export interface SourceBindingResult<
  Key extends string = string,
  Metadata = unknown,
> {
  readonly files: Readonly<Record<string, string>>;
  readonly bindings: readonly SourceBinding<Key, Metadata>[];
}

/** Discover bindings without owning indexing or rendering. */
export interface SourceBindingProvider<
  Key extends string = string,
  Metadata = unknown,
> {
  extract(
    files: Readonly<Record<string, string>>,
    keys: readonly Key[],
  ):
    | SourceBindingResult<Key, Metadata>
    | Promise<SourceBindingResult<Key, Metadata>>;
}
