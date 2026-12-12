type Node = {
  type: string;
  lang?: string;
  value?: string;
  children?: Node[];
  position?: unknown;
};

/** Replace Mermaid fences with a host-provided MDX diagram component. */
export function remarkMermaid() {
  return (tree: unknown) => {
    function visit(node: Node) {
      if (!node.children) return;
      node.children = node.children.map((child) => {
        if (child.type === "code" && child.lang?.toLowerCase() === "mermaid") {
          return {
            type: "mdxJsxFlowElement",
            name: "MermaidDiagram",
            attributes: [
              {
                type: "mdxJsxAttribute",
                name: "source",
                value: child.value ?? "",
              },
            ],
            children: [],
            position: child.position,
          };
        }
        visit(child);
        return child;
      });
    }
    visit(tree as Node);
  };
}
