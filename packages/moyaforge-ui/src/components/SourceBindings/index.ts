export type { SourceRange, SourceBinding, SourceIndex, SourceBindingResult, SourceBindingProvider } from "./types.js";
export { createSourceIndex } from "./createSourceIndex.js";
export { parseTaggedComment, type TaggedCommentOptions } from "./parseTaggedComment.js";
export { extractTaggedCommentBindings, createTaggedCommentBindingProvider, type CommentSyntax, type TaggedCommentBindingOptions } from "./extractTaggedCommentBindings.js";
export { createTreeSitterBindingProvider, type TreeSitterBindingOptions, type TreeSitterBindingNode, type TreeSitterBindingTree } from "./treeSitterBindingProvider.js";
export { resolveTraceBindings, type ResolvedTraceBindings } from "./resolveTraceBindings.js";
