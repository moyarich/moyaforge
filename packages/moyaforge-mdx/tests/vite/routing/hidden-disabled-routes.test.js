import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { readMetadataExport } from "../helpers/read-metadata-export.js";
import { summarizeRegistryImports } from "../helpers/summarize-registry-imports.js";
import { mdxRegistryPlugin } from "../../../dist/vite/plugin.js";

describe("hidden disabled routes", () => {
  let root;
  const checks = {
    includesVisiblePagesInBothRegistryModules: [],
    includesHiddenPagesInBothRegistryModules: [],
    excludesDisabledPagesFromBothRegistryModules: [],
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
      checks.includesVisiblePagesInBothRegistryModules.push(async () => {
        expect(code).toMatch(/01-visible\/page\.md/);
      });
      checks.includesHiddenPagesInBothRegistryModules.push(async () => {
        expect(code).toMatch(/02-hidden\/page\.mdx/);
      });
      checks.excludesDisabledPagesFromBothRegistryModules.push(async () => {
        expect(code).not.toMatch(/03-disabled\/page\.mdx/);
      });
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
    checks.retainsDisabledPagesInTheMetadataInventory.push(async () => {
      expect(metadata).toMatch(/03-disabled\/page\.mdx/); // inventory retains disabled pages
    });
  });

  afterAll(async () => {
    if (root) await rm(root, { recursive: true, force: true });
  });

  it("includes visible pages in both registry modules", async () => {
    expect(checks.includesVisiblePagesInBothRegistryModules.length).toBeGreaterThan(0);
    for (const check of checks.includesVisiblePagesInBothRegistryModules) await check();
  });

  it("includes hidden pages in both registry modules", async () => {
    expect(checks.includesHiddenPagesInBothRegistryModules.length).toBeGreaterThan(0);
    for (const check of checks.includesHiddenPagesInBothRegistryModules) await check();
  });

  it("excludes disabled pages from both registry modules", async () => {
    expect(checks.excludesDisabledPagesFromBothRegistryModules.length).toBeGreaterThan(0);
    for (const check of checks.excludesDisabledPagesFromBothRegistryModules) await check();
  });

  it("retains disabled pages in the metadata inventory", async () => {
    expect(checks.retainsDisabledPagesInTheMetadataInventory.length).toBeGreaterThan(0);
    for (const check of checks.retainsDisabledPagesInTheMetadataInventory) await check();
  });
});
