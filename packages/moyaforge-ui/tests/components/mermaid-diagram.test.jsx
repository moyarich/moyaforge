import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { MermaidDiagram } from "../../src/components/MermaidDiagram/index.js";

test("diagram source remains available during server rendering", () => {
  const html = renderToStaticMarkup(
    createElement(MermaidDiagram, { source: "flowchart LR\nA --> B" }),
  );
  expect(html).toContain("Diagram source");
  expect(html).toContain("flowchart");
  expect(html).toContain("data-moyaforge-highlighted-code");
  expect(
    new Set(html.match(/--shiki-light:#[0-9a-f]+/gi)).size,
  ).toBeGreaterThan(1);
  expect(new Set(html.match(/--shiki-dark:#[0-9a-f]+/gi)).size).toBeGreaterThan(
    1,
  );
  expect(html).toContain("Rendering diagram");
});
