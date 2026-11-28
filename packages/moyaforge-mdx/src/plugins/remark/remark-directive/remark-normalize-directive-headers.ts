import type { Processor } from "unified";
import {
  remarkDirectiveParser,
  type DirectiveHeaderRule,
} from "./remark-directive-parser.js";

/** Install the shared directive parser on the current unified processor with the supplied header rules and asset policy. */
export function remarkNormalizeDirectiveHeaders(
  this: Processor,
  headerRules: readonly DirectiveHeaderRule[] = [],
  options: { allowInlinePreviewStyles?: boolean } = {},
) {
  remarkDirectiveParser.call(this, headerRules, options);
}
