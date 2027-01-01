import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { summarizeRegistryImports } from "../helpers/summarize-registry-imports.js";
import { mdxRegistryPlugin } from "../../../dist/vite/plugin.js";

describe("canonical page modules", () => {
  it.each([
    "includes canonical page.md files in both registry modules",
    "includes canonical page.mdx files in both registry modules",
    "excludes README and notes files from both registry modules",
  ])("%s", async (behavior) => {
    const root = await mkdtemp(join(tmpdir(), "moyaforge-pages-only-"));
    try {
      await mkdir(join(root, "docs", "01-guide"), { recursive: true });
      await writeFile(join(root, "docs", "page.md"), "# Home");
      await writeFile(join(root, "docs", "01-guide", "page.mdx"), "# Guide");
      await writeFile(join(root, "docs", "README.md"), "# Internal notes");
      await writeFile(
        join(root, "docs", "01-guide", "notes.mdx"),
        "# Not a page",
      );
      const plugin = mdxRegistryPlugin({
        root,
        registry: {
          sources: { docs: { base: "docs", include: ["**/*.md", "**/*.mdx"] } },
        },
      });
      for (const name of ["registry", "lazy-registry"]) {
        const id = plugin.resolveId.handler.call(
          {},
          `virtual:moyaforge-mdx/${name}`,
        );
        const code = await plugin.load.handler.call({}, id);
        console.log(name, summarizeRegistryImports(code, root));
        if (behavior === "includes canonical page.md files in both registry modules") {
          expect(code).toMatch(/page\.md/);
        }
        if (behavior === "includes canonical page.mdx files in both registry modules") {
          expect(code).toMatch(/page\.mdx/);
        }
        if (behavior === "excludes README and notes files from both registry modules") {
          expect(code).not.toMatch(/README\.md|notes\.mdx/);
        }
      }
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });
});
