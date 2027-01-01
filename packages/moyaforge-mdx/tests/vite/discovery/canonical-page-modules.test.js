import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { summarizeRegistryImports } from "../helpers/summarize-registry-imports.js";
import { mdxRegistryPlugin } from "../../../dist/vite/plugin.js";

describe("canonical page modules", () => {
  it("broad globs expose only canonical page.md and page.mdx modules", async () => {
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
        expect(code).toMatch(/page\.md/);
        expect(code).toMatch(/page\.mdx/);
        expect(code).not.toMatch(/README\.md|notes\.mdx/);
      }
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });
});
