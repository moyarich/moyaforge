import { test, expect } from "vitest";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { DocsLayout } from "../../../moyaforge-ui/src/components/Layout/DocsLayout/DocsLayout.js";
import { Sidebar } from "../../../moyaforge-ui/src/components/Sidebar/index.js";

const render = (sidebar) =>
  renderToStaticMarkup(
    h(
      DocsLayout,
      {
        pages: [],
        sidebar,
        toc: false,
      },
      h("p", null, "Article"),
    ),
  );

test("DocsLayout accepts Sidebar as the complete sidebar slot", () => {
  const html = render(
    h(Sidebar, { "data-custom-sidebar": "" }, "Custom navigation"),
  );
  expect(html).toContain('data-moyaforge-sidebar=""');
  expect(html).toContain("Custom navigation");
  expect(html).not.toContain("data-moyaforge-docs-sidebar");
  expect(html).toContain("Article");
});
test("DocsLayout defaults to generated navigation and allows omitting the sidebar", () => {
  expect(render(undefined)).toContain("data-moyaforge-docs-sidebar");
  expect(render(null)).not.toContain("data-moyaforge-docs-sidebar");
});

test("documentation shell forwards optional sidebar metadata and outline slots", async () => {
  const { DocumentationSite } =
    await import("../../../moyaforge-ui/src/components/Layout/DocumentationSite/DocumentationSite.tsx");
  const renderSite = (props) =>
    renderToStaticMarkup(
      h(DocumentationSite, { title: "Docs", ...props }, "Content"),
    );
  const defaults = renderSite({});
  expect(defaults).not.toContain('class="mf-version"');
  expect(defaults).not.toContain("v0.1");
  const configured = renderSite({
    sidebarLabel: "Product",
    sidebarVersion: "v2",
    outline: h("aside", { "data-custom-outline": "" }, "Custom outline"),
  });
  expect(configured).toContain("Product<span>v2</span>");
  expect(configured).toContain("data-custom-outline");
  expect(configured).not.toContain('class="mf-outline"');
  expect(renderSite({ outline: null })).not.toContain('class="mf-outline"');
  expect(
    renderSite({ sidebarHeader: h("strong", null, "Custom header") }),
  ).toContain("<strong>Custom header</strong>");
});
