import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { readMetadataExport } from "../helpers/read-metadata-export.js";
import { mdxRegistryPlugin } from "../../../dist/vite/plugin.js";

describe("registry cache invalidation", () => {
  let root;
  const results = {
    original: undefined,
    cached: undefined,
    lazy: undefined,
    updated: undefined,
    comparison: undefined,
    invalidatedCount: undefined,
  };

  beforeAll(async () => {
    root = await mkdtemp(join(tmpdir(), "moyaforge-registry-cache-"));
    const directory = join(root, "docs");
    await mkdir(directory, { recursive: true });
    const file = join(directory, "page.mdx");
    await writeFile(file, "---\ntitle: Original\n---\n# Original");
    const plugin = mdxRegistryPlugin({
      root,
      registry: {
        sources: { docs: { base: "docs", include: ["**/page.mdx"] } },
      },
    });
    const metadataId = plugin.resolveId.handler.call(
      {},
      "virtual:moyaforge-mdx/metadata",
    );
    const lazyId = plugin.resolveId.handler.call(
      {},
      "virtual:moyaforge-mdx/lazy-registry",
    );
    const first = await plugin.load.handler.call({}, metadataId);
    results.original = first;
    await writeFile(file, "---\ntitle: Updated\n---\n# Updated");
    // Discovery is cached across module loads until Vite invalidates it.
    const cached = await plugin.load.handler.call({}, metadataId);
    results.cached = { actual: cached, expected: first };
    const lazy = await plugin.load.handler.call({}, lazyId);
    results.lazy = lazy;
    const invalidated = [];
    const listeners = new Map();
    plugin.configureServer({
      watcher: {
        add() {},
        on(name, listener) {
          listeners.set(name, listener);
        },
      },
      moduleGraph: {
        getModuleById(id) {
          return { id };
        },
        invalidateModule(module) {
          invalidated.push(module.id);
        },
      },
      ws: { send() {} },
    });
    listeners.get("change")(file);
    const second = await plugin.load.handler.call({}, metadataId);
    console.log("Metadata is cached until a source change event invalidates it. Compare the original, cached and updated titles.");
    console.log("Titles:", {
      original: readMetadataExport(first, "pages")[0].title,
      cached: readMetadataExport(cached, "pages")[0].title,
      updated: readMetadataExport(second, "pages")[0].title,
    });
    console.log("Invalidated virtual modules must be regenerated when requested after a source change.");
    console.log(
      "Invalidated modules:",
      invalidated.map((id) => id.replace(/^\0/, "")),
    );
    results.updated = second;
    results.comparison = { actual: first, expected: second };
    results.invalidatedCount = invalidated.length;
  });

  afterAll(async () => {
    if (root) await rm(root, { recursive: true, force: true });
  });

  it("loads the original metadata before a source file changes", () => {
    expect(results.original).toMatch(/Original/);
  });

  it("retains cached metadata until a source change event occurs", () => {
    expect(results.cached.actual).toBe(results.cached.expected);
  });

  it("keeps the lazy registry available while metadata is cached", () => {
    expect(results.lazy).toMatch(/lazyPages/);
  });

  it("returns updated metadata after a source change event", () => {
    expect(results.updated).toMatch(/Updated/);
  });

  it("replaces the original metadata after cache invalidation", () => {
    expect(results.comparison.actual).not.toBe(results.comparison.expected);
  });

  it("invalidates all three virtual registry modules after a source change", () => {
    expect(results.invalidatedCount).toBe(3);
  });
});
