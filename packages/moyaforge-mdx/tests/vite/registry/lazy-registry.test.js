import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { summarizeRegistryImports } from "../helpers/summarize-registry-imports.js";
import { mdxRegistryPlugin } from "../../../dist/vite/plugin.js";

describe("Lazy registry", () => {
  let root;
  let lazy;
  let legacy;
  let lazyId;
  let legacyId;

  beforeAll(async () => {
    root = await mkdtemp(join(tmpdir(), "moyaforge-mdx-"));
    await mkdir(join(root, "docs", "01-guide"), { recursive: true });
    await writeFile(join(root, "docs", "01-guide", "page.mdx"), "# Guide");
    const plugin = mdxRegistryPlugin({
      root,
      registry: {
        sources: { docs: { base: "docs", include: ["**/page.mdx"] } },
      },
    });
    lazyId = plugin.resolveId.handler.call(
      {},
      "virtual:moyaforge-mdx/lazy-registry",
    );
    legacyId = plugin.resolveId.handler.call(
      {},
      "virtual:moyaforge-mdx/registry",
    );
    lazy = await plugin.load.handler.call({}, lazyId);
    legacy = await plugin.load.handler.call({}, legacyId);
    console.log("The lazy-only registry loads registered pages on demand, without static page imports. This does not restrict imports authored inside MDX documents.");
    console.log("Lazy registry:", summarizeRegistryImports(lazy, root));
    console.log("The standard registry exposes both eager (static) and on-demand (dynamic) page imports.");
    console.log("Standard registry:", summarizeRegistryImports(legacy, root));
  });

  afterAll(async () => {
    if (root) await rm(root, { recursive: true, force: true });
  });

  it("resolves both virtual module IDs", () => {
    expect(lazyId).toBeTruthy();
    expect(legacyId).toBeTruthy();
  });

  it("generates dynamic imports", () => {
    expect(lazy).toMatch(/lazyPages/);
    expect(lazy).toMatch(/\(\) => import\(/);
  });

  it("omits eager imports and pages", () => {
    expect(lazy).not.toMatch(/import \* as page/);
    expect(lazy).not.toMatch(/pages: \{/);
  });

  it("provides eager and on-demand imports in the standard registry", () => {
    expect(legacy).toMatch(/import \* as page/);
    expect(legacy).toMatch(/pages: \{/);
  });
});
