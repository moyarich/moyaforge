import {
  directiveTitle,
  directiveHeader,
  type DirectiveNode,
  type DirectiveAttribute,
  directiveType,
} from "../remark-directive/directive-node.js";
import { directivePropAttribute } from "../remark-directive/directive-attributes.js";
import type { VFile } from "vfile";
import type { Root } from "mdast";

/** Resolve an example path to a trusted, host-registered component at render time. */
export interface FilePreviewOptions {
  component?: string;
  /** Host-owned validation of a file reference. Undefined rejects the build. */
  resolveReference?: (
    reference: string,
    authoredFile: string | undefined,
    kind: "example" | "source",
  ) => string | undefined;
}
type Node = {
  type: string;
  children?: Node[];
  value?: string;
  data?: { hProperties?: Record<string, unknown> };
};
type Attribute = DirectiveAttribute;

/**
 * Convert declarative preview directives into host-resolved MDX component elements.
 * Requires a relative JSX/TSX example reference and optionally accepts a separate source reference; does not execute referenced files.
 * @param options - Component name (default PreviewDirective) and optional host reference resolver.
 * @returns A remark transformer that replaces preview directives in the AST.
 * @throws During transformation if references are invalid, duplicate, missing or rejected by the resolver.
 */
export function remarkMapFilePreviewDirectives({
  component = "PreviewDirective",
  resolveReference,
}: FilePreviewOptions = {}) {
  /** Transform file-backed preview containers in the supplied Markdown tree. */
  return (tree: Root, file: VFile) => {
    /** Recursively resolve preview references and construct the configured JSX component, rejecting invalid or duplicate references. */
    const visit = (node: Node): Node => {
      if (directiveType(node) !== "preview") {
        if (node.children) node.children = node.children.map(visit);
        return node;
      }
      const children = [...(node.children ?? [])];
      const label = directiveTitle(children[0]);
      const header =
        (node as DirectiveNode).directiveHeader ??
        directiveHeader(children[0] as DirectiveNode, file);
      if (label !== undefined) children.shift();
      const refs: Record<string, string> = {};
      for (const child of children) {
        if (child.type !== "paragraph" || !child.children) continue;
        const text = child.children
          .map(
            /** Extract literal paragraph text for reference parsing. */ (n) =>
              n.value ?? "",
          )
          .join("");
        const match = /^(example|source):\s*(\S+)\s*$/.exec(text);
        if (!match) continue;
        const value = match[2];
        if (
          !(match[1] === "example"
            ? /^\.\/[a-zA-Z0-9_./-]+\.(?:tsx|jsx)$/.test(value)
            : /^\.\/[a-zA-Z0-9_./-]+\.(?:tsx|jsx|ts|js|css)$/.test(value)) ||
          value.includes("\\") ||
          value
            .slice(2)
            .split("/")
            .some(
              /** Reject empty, hidden or parent directory path segments. */ (
                part,
              ) => part === ".." || part.startsWith(".") || part === "",
            ) ||
          /[?#]/.test(value)
        )
          throw new Error(
            `Invalid preview ${match[1]} reference: ${value}. Use a relative file in the current example directory.`,
          );
        if (refs[match[1]])
          throw new Error(`Duplicate preview ${match[1]} reference.`);
        const resolved = resolveReference
          ? resolveReference(value, file.path, match[1] as "example" | "source")
          : value;
        if (!resolved)
          throw new Error(
            "Unresolved preview " + match[1] + " reference: " + value,
          );
        refs[match[1]] = resolved;
      }
      if (!refs.example)
        throw new Error(
          "::: preview requires an example: ./Example.tsx reference.",
        );
      if (
        refs.source &&
        refs.source !== refs.example &&
        !/\.(?:tsx|jsx|ts|js|css)$/.test(refs.source)
      )
        throw new Error("Invalid preview source reference.");
      const attributes: Attribute[] = [
        ...(label
          ? [{ type: "mdxJsxAttribute" as const, name: "title", value: label }]
          : []),
        ...Object.entries(refs).map(
          /** Convert resolved references to literal JSX attributes. */ ([
            name,
            value,
          ]) => ({
            type: "mdxJsxAttribute" as const,
            name,
            value,
          }),
        ),
      ];
      for (const [name, value] of Object.entries(header?.props ?? {})) {
        if (["example", "source", "no-title"].includes(name)) continue;
        const index = attributes.findIndex(
          /** Find an existing attribute to replace with an explicit authored prop. */ (
            attribute,
          ) => attribute.name === name,
        );
        const attribute = directivePropAttribute(name, value);
        if (index < 0) attributes.push(attribute);
        else attributes[index] = attribute;
      }
      return {
        type: "mdxJsxFlowElement",
        name: component,
        attributes,
        children: [],
      } as unknown as Node;
    };
    const root = tree as unknown as Node;
    root.children = (root.children ?? []).map(visit);
  };
}
