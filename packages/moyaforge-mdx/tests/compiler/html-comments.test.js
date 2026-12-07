import assert from "node:assert/strict";
import { test } from "vitest";
import { compile } from "@mdx-js/mdx";
import { createMdxOptions, extractPageHeadings } from "../../dist/index.js";

for (const extension of ["md", "mdx"]) {
  test(`HTML comments are ignored in ${extension} discovery and compilation`, async () => {
    const source = [
      "# Guide",
      "",
      "<!-- release-preparation:start -->",
      "",
      "<!--",
      "## Hidden heading",
      "-->",
      "",
      "## Setup",
      "",
      "Text <!-- hidden inline --> continues.",
      "",
      "`<!-- literal inline -->`",
      "",
      "```html",
      "<!-- literal fence -->",
      "```",
    ].join("\n");
    const path = `page.${extension}`;
    const headings = await extractPageHeadings(source, path);
    assert.deepEqual(
      headings[0].children.map((entry) => entry.id),
      ["setup"],
    );
    const output = String(
      await compile({ value: source, path }, createMdxOptions()),
    );
    assert.doesNotMatch(
      output,
      /release-preparation|Hidden heading|hidden inline/,
    );
    assert.match(output, /literal inline/);
    assert.match(output, /literal fence/);
  });
}
