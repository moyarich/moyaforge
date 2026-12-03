import type { Root, RootContent } from "mdast";
import remarkParse from "remark-parse";
import { unified, type Processor } from "unified";

const markdownParser = unified().use(remarkParse);

/**
 * Ignore HTML comments recognized by CommonMark before the MDX parser runs.
 * Mask only comment nodes, preserving authored offsets and line endings.
 * Literal comment markers in fenced/inline code and escaped text remain intact.
 */
export function remarkHtmlComments(this: Processor) {
  const parse = this.parser;
  if (!parse) return;
  this.parser = (source, file) => {
    if (!source.includes("<!--")) return parse(source, file);
    const tree = markdownParser.parse(source) as Root;
    const ranges: { start: number; end: number }[] = [];
    function visit(node: Root | RootContent) {
      if (node.type === "html") {
        const start = node.position?.start.offset;
        const comment = /^<!--[\s\S]*?-->/.exec(node.value);
        if (start !== undefined && comment) {
          ranges.push({ start, end: start + comment[0].length });
        }
      }
      if ("children" in node) {
        for (const child of node.children) visit(child as RootContent);
      }
    }
    visit(tree);
    let masked = source;
    for (const { start, end } of ranges.sort((a, b) => b.start - a.start)) {
      masked =
        masked.slice(0, start) +
        masked.slice(start, end).replace(/[^\r\n]/g, " ") +
        masked.slice(end);
    }
    return parse(masked, file);
  };
}
