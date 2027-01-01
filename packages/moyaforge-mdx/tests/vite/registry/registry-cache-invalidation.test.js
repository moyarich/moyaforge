import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { readMetadataExport } from "../helpers/read-metadata-export.js";
import { mdxRegistryPlugin } from "../../../dist/vite/plugin.js";

describe("registry cache invalidation", () => {
  let root;
  const checks = {
    loadsTheOriginalMetadataBeforeASourceFileChanges: [],
    retainsCachedMetadataUntilASourceChangeEventOccurs: [],
    keepsTheLazyRegistryAvailableWhileMetadataIsCached: [],
    returnsUpdatedMetadataAfterASourceChangeEvent: [],
    replacesTheOriginalMetadataAfterCacheInvalidation: [],
    invalidatesAllThreeVirtualRegistryModulesAfterASourceChange: [],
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
    checks.loadsTheOriginalMetadataBeforeASourceFileChanges.push(async () => {
      expect(first).toMatch(/Original/);
    });
    await writeFile(file, "---\ntitle: Updated\n---\n# Updated");
    // Discovery is cached across module loads until Vite invalidates it.
    const cached = await plugin.load.handler.call({}, metadataId);
    checks.retainsCachedMetadataUntilASourceChangeEventOccurs.push(async () => {
      expect(cached).toBe(first);
    });
    const lazy = await plugin.load.handler.call({}, lazyId);
    checks.keepsTheLazyRegistryAvailableWhileMetadataIsCached.push(async () => {
      expect(lazy).toMatch(/lazyPages/);
    });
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
    console.log("Titles:", {
      original: readMetadataExport(first, "pages")[0].title,
      cached: readMetadataExport(cached, "pages")[0].title,
      updated: readMetadataExport(second, "pages")[0].title,
    });
    console.log(
      "Invalidated modules:",
      invalidated.map((id) => id.replace(/^\0/, "")),
    );
    checks.returnsUpdatedMetadataAfterASourceChangeEvent.push(async () => {
      expect(second).toMatch(/Updated/);
    });
    checks.replacesTheOriginalMetadataAfterCacheInvalidation.push(async () => {
      expect(first).not.toBe(second);
    });
    checks.invalidatesAllThreeVirtualRegistryModulesAfterASourceChange.push(async () => {
      expect(invalidated.length).toBe(3);
    });
  });

  afterAll(async () => {
    if (root) await rm(root, { recursive: true, force: true });
  });

  it("loads the original metadata before a source file changes", async () => {
    expect(checks.loadsTheOriginalMetadataBeforeASourceFileChanges.length).toBeGreaterThan(0);
    for (const check of checks.loadsTheOriginalMetadataBeforeASourceFileChanges) await check();
  });

  it("retains cached metadata until a source change event occurs", async () => {
    expect(checks.retainsCachedMetadataUntilASourceChangeEventOccurs.length).toBeGreaterThan(0);
    for (const check of checks.retainsCachedMetadataUntilASourceChangeEventOccurs) await check();
  });

  it("keeps the lazy registry available while metadata is cached", async () => {
    expect(checks.keepsTheLazyRegistryAvailableWhileMetadataIsCached.length).toBeGreaterThan(0);
    for (const check of checks.keepsTheLazyRegistryAvailableWhileMetadataIsCached) await check();
  });

  it("returns updated metadata after a source change event", async () => {
    expect(checks.returnsUpdatedMetadataAfterASourceChangeEvent.length).toBeGreaterThan(0);
    for (const check of checks.returnsUpdatedMetadataAfterASourceChangeEvent) await check();
  });

  it("replaces the original metadata after cache invalidation", async () => {
    expect(checks.replacesTheOriginalMetadataAfterCacheInvalidation.length).toBeGreaterThan(0);
    for (const check of checks.replacesTheOriginalMetadataAfterCacheInvalidation) await check();
  });

  it("invalidates all three virtual registry modules after a source change", async () => {
    expect(checks.invalidatesAllThreeVirtualRegistryModulesAfterASourceChange.length).toBeGreaterThan(0);
    for (const check of checks.invalidatesAllThreeVirtualRegistryModulesAfterASourceChange) await check();
  });
});
