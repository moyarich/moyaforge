export interface TaggedCommentOptions<Metadata = unknown> {
  tag?: string;
  /** Extract a stable binding identity from parsed metadata. */
  getBindingId?: (metadata: Metadata) => string | undefined;
  parseMetadata?: (value: string) => Metadata;
}

export function parseTaggedComment<Metadata = unknown>(
  body: string,
  options: TaggedCommentOptions<Metadata> = {},
): { key: string; id?: string; metadata?: Metadata } | undefined {
  const tag = options.tag ?? "step";
  if (!/^[\w-]+$/.test(tag)) throw new Error("Invalid annotation tag");
  const text = body.trim();
  const prefix = "@" + tag;
  if (
    text !== prefix &&
    !text.startsWith(prefix + " ") &&
    !text.startsWith(prefix + "\t")
  )
    return;
  const match = /^([\w.-]+)(?:\s+([\s\S]+))?$/.exec(
    text.slice(prefix.length).trim(),
  );
  if (!match) throw new Error("Invalid tagged comment: " + text);
  if (!match[2]) return { key: match[1] };
  const metadata = options.parseMetadata
    ? options.parseMetadata(match[2])
    : (JSON.parse(match[2]) as Metadata);
  if (
    metadata === null ||
    typeof metadata !== "object" ||
    Array.isArray(metadata)
  )
    throw new Error("Annotation metadata must be an object");
  const id = options.getBindingId
    ? options.getBindingId(metadata)
    : (metadata as { id?: unknown }).id;
  if (id !== undefined && (typeof id !== "string" || !id.trim()))
    throw new Error("Invalid binding id");
  return { key: match[1], metadata, ...(id === undefined ? {} : { id }) };
}
