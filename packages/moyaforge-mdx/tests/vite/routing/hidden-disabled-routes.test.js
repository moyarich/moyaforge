import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { readMetadataExport } from "../helpers/read-metadata-export.js";
import { summarizeRegistryImports } from "../helpers/summarize-registry-imports.js";
import { mdxRegistryPlugin } from "../../../dist/vite/plugin.js";

describe("hidden disabled routes", () => {
  it.each([
    "visible route included",
    "hidden route included",
    "disabled route excluded",
    "disabled page retained in inventory",
  ])("%s", async (behavior) => {
    const root = await mkdtemp(join(tmpdir(), "moyaforge-route-pages-"));
    try {
      for (const folder of ["01-visible", "02-hidden", "03-disabled"]) {
        await mkdir(join(root, "docs", folder), { recursive: true });
      }
      await writeFile(join(root, "docs", "01-visible", "page.md"), "# Visible");
      await writeFile(
        join(root, "docs", "02-hidden", "page.mdx"),
        "---\nnavigation: hidden\n---\n# Hidden",
      );
      await writeFile(
        join(root, "docs", "03-disabled", "page.mdx"),
        "---\nnavigation: disabled\n---\n# Disabled",
      );
      const plugin = mdxRegistryPlugin({
        root,
        registry: {
          sources: {
            docs: { base: "docs", include: ["**/page.md", "**/page.mdx"] },
          },
        },
      });
      for (const name of ["registry", "lazy-registry"]) {
        const id = plugin.resolveId.handler.call(
          {},
          `virtual:moyaforge-mdx/${name}`,
        );
        const code = await plugin.load.handler.call({}, id);
        console.log(name, summarizeRegistryImports(code, root));
        if (behavior === "visible route included") {
          expect(code).toMatch(/01-visible\/page\.md/);
        }
        if (behavior === "hidden route included") {
          expect(code).toMatch(/02-hidden\/page\.mdx/);
        }
        if (behavior === "disabled route excluded") {
          expect(code).not.toMatch(/03-disabled\/page\.mdx/);
        }
      }
      const id = plugin.resolveId.handler.call(
        {},
        "virtual:moyaforge-mdx/metadata",
      );
      const metadata = await plugin.load.handler.call({}, id);
      const routes = readMetadataExport(metadata, "routes");
      const navigation = readMetadataExport(metadata, "navigation");
      console.table(
        readMetadataExport(metadata, "pages").map(({ file, path }) => ({
          file,
          route: routes.some((page) => page.path === path),
          menu: navigation.some((page) => page.path === path),
        })),
      );
      if (behavior === "disabled page retained in inventory") {
        expect(metadata).toMatch(/03-disabled\/page\.mdx/); // inventory retains disabled pages
      }
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });
});
