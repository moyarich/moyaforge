import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { MermaidDiagram } from "../../src/components/MermaidDiagram/index.js";

test("diagram source remains available during server rendering", () => {
  const html = renderToStaticMarkup(createElement(MermaidDiagram, { source: "flowchart LR\nA --> B" }));
  expect(html).toContain("Diagram source");
  expect(html).toContain("flowchart LR");
  expect(html).toContain("Rendering diagram");
});
