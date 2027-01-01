import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { readMetadataExport } from "../helpers/read-metadata-export.js";
import { summarizeRegistryImports } from "../helpers/summarize-registry-imports.js";
import { mdxRegistryPlugin } from "../../../dist/vite/plugin.js";

describe("hidden disabled routes", () => {
  let root;
  const results = {
    includesVisiblePagesInBothRegistryModules: [],
    retainsDisabledPagesInTheMetadataInventory: [],
  };

  beforeAll(async () => {
    root = await mkdtemp(join(tmpdir(), "moyaforge-route-pages-"));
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
      results.includesVisiblePagesInBothRegistryModules.push(code);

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
    results.retainsDisabledPagesInTheMetadataInventory.push(metadata);
  });

  afterAll(async () => {
    if (root) await rm(root, { recursive: true, force: true });
  });

  it("includes visible pages in both registry modules", async () => {
    expect(results.includesVisiblePagesInBothRegistryModules.length).toBeGreaterThan(0);
    for (const actual of results.includesVisiblePagesInBothRegistryModules) {
      expect(actual).toMatch(/01-visible\/page\.md/);
    }
  });

  it("includes hidden pages in both registry modules", async () => {
    expect(results.includesVisiblePagesInBothRegistryModules.length).toBeGreaterThan(0);
    for (const actual of results.includesVisiblePagesInBothRegistryModules) {
      expect(actual).toMatch(/02-hidden\/page\.mdx/);
    }
  });

  it("excludes disabled pages from both registry modules", async () => {
    expect(results.includesVisiblePagesInBothRegistryModules.length).toBeGreaterThan(0);
    for (const actual of results.includesVisiblePagesInBothRegistryModules) {
      expect(actual).not.toMatch(/03-disabled\/page\.mdx/);
    }
  });

  it("retains disabled pages in the metadata inventory", async () => {
    expect(results.retainsDisabledPagesInTheMetadataInventory.length).toBeGreaterThan(0);
    for (const actual of results.retainsDisabledPagesInTheMetadataInventory) {
      expect(actual).toMatch(/03-disabled\/page\.mdx/);
    }
  });
});
