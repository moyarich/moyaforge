import { compile } from "@mdx-js/mdx";
import { expect, test } from "vitest";
import { createMdxOptions } from "../../dist/index.js";

const source =
  '~~~mermaid\nflowchart LR\nA["{value}"] --> B\n~~~\n\n~~~js\nconst x = 1;\n~~~';

test.each(["page.md", "page.mdx"])(
  "Mermaid fences compile in %s",
  async (path) => {
    const output = String(
      await compile(
        { path, value: source },
        createMdxOptions({ mermaid: true }),
      ),
    );
    expect(output).toContain("MermaidDiagram");
    expect(output).toContain("flowchart LR");
    expect(output).toContain("{value}");
    expect(output).toContain("language-js");
    expect(output).not.toContain("language-mermaid");
  },
);

test("Mermaid transformation is opt-in for hosts", async () => {
  const output = String(
    await compile({ path: "page.mdx", value: source }, createMdxOptions()),
  );
  expect(output).toContain("language-mermaid");
  expect(output).not.toContain("MermaidDiagram");
});
