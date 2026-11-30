import { normalizeDirectiveType } from "../remark-directive/directive-node.js";

/**
 * Presentation-neutral mapping for arbitrary ::: type Title custom blocks.
 *
 * No type enumerations: consumers own the styling for every generated class.
 */
export const customBlockOptions = {
  containerTagName: "div",
  /** Generate the base custom-block class and an optional normalized type class. */
  containerClassName: (type?: string) => [
    "custom-block",
    ...(type ? [normalizeDirectiveType(type)] : []),
  ],
  /** Attach the normalized directive type as data-type when supplied. */
  containerProperties: (type?: string) =>
    type ? { "data-type": normalizeDirectiveType(type) } : {},
  titleTagName: "p",
  titleClassName: "custom-block-title",
};
