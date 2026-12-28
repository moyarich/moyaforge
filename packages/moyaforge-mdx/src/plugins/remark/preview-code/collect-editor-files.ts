import { namedCodeBlock } from "../code-block/named-code-block.js";
import { directivePropAttribute } from "../remark-directive/directive-attributes.js";
import type {
  DirectiveAttribute,
  DirectiveNode,
} from "../remark-directive/directive-node.js";

/** Turn authored fences into literal editable files, never executable MDX. */
export function collectEditorFiles(
  children: DirectiveNode[],
  attributes: DirectiveAttribute[],
): DirectiveNode[] {
  if (!children.length || children.some((node) => node.type !== "code"))
    throw new Error("preview-code-editor requires one or more code fences.");

  const names = new Set<string>();
  const extensions: Record<string, string> = {
    javascript: "js",
    typescript: "ts",
    python: "py",
  };
  const files = children.map((node, index) => {
    const language = node.lang?.toLowerCase();
    if (!language || !/^[a-z0-9_+-]+$/.test(language))
      throw new Error("preview-code-editor requires a language on each fence.");
    const named = namedCodeBlock(node);
    const name =
      named?.label ??
      `example${index === 0 ? "" : "-" + (index + 1)}.${extensions[language] ?? language}`;
    if (!/^[\w-]+(?:\.[\w-]+)*$/.test(name) || names.has(name))
      throw new Error(
        "Invalid or duplicate preview-code-editor filename: " + name,
      );
    names.add(name);
    const editorLanguage =
      language === "tsx" || language === "ts"
        ? "typescript"
        : language === "jsx" || language === "js"
          ? "javascript"
          : language;
    return {
      name,
      language: editorLanguage,
      value: named?.code ?? node.value ?? "",
    };
  });
  if (attributes.some((attribute) => attribute.name === "files"))
    throw new Error(
      "preview-code-editor files must be supplied as code fences.",
    );
  if (!attributes.some((attribute) => attribute.name === "title"))
    attributes.push(directivePropAttribute("title", "Code editor"));
  attributes.push(directivePropAttribute("files", files));
  return [];
}
