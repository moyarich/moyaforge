import { test, expect } from "vitest";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Sidebar } from "../../src/components/Sidebar/index.js";

test("documentation variant composes independent header, navigation, outline and footer", () => {
  const html = renderToStaticMarkup(
    h(
      Sidebar,
      { variant: "documentation", as: "aside", wrapNavigation: true },
      h(Sidebar.Header, null, "Header slot"),
      h(
        Sidebar.ScrollArea,
        null,
        h(Sidebar.Navigation, {
          pages: [{ url: "/docs", title: "Overview" }],
          currentUrl: "/docs",
        }),
        h("div", null, "Outline slot"),
      ),
      h(Sidebar.Footer, null, "Footer slot"),
    ),
  );
  expect(html).toContain('data-variant="documentation"');
  expect(html).toContain("mf-sidebar-wrap-navigation");
  expect(html).toContain("mf-sidebar-scroll");
  expect(html).toContain('aria-current="page"');
  expect(html.indexOf("Header slot")).toBeLessThan(html.indexOf("Overview"));
  expect(html.indexOf("Overview")).toBeLessThan(html.indexOf("Outline slot"));
  expect(html.indexOf("Outline slot")).toBeLessThan(
    html.indexOf("Footer slot"),
  );
});

test("grouped navigation supports controlled selection independently of variant", () => {
  const groups = [
    {
      source: "docs",
      label: "Guide",
      collapsible: true,
      nodes: [
        {
          path: "/docs",
          page: { path: "/docs", title: "Overview" },
          children: [],
        },
      ],
    },
  ];
  for (const variant of ["default", "documentation"]) {
    const html = renderToStaticMarkup(
      h(
        Sidebar,
        { variant, as: "aside" },
        h(Sidebar.Navigation, { groups, currentUrl: "/docs" }),
      ),
    );
    expect(html).toContain('aria-current="page"');
    expect(html).toContain('aria-expanded="true"');
  }
});
