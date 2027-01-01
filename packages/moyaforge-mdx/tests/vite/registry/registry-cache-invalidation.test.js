import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { readMetadataExport } from "../helpers/read-metadata-export.js";
import { mdxRegistryPlugin } from "../../../dist/vite/plugin.js";

describe("registry cache invalidation", () => {
  let root;
  const results = {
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
    results.loadsTheOriginalMetadataBeforeASourceFileChanges.push(first);
    await writeFile(file, "---\ntitle: Updated\n---\n# Updated");
    // Discovery is cached across module loads until Vite invalidates it.
    const cached = await plugin.load.handler.call({}, metadataId);
    results.retainsCachedMetadataUntilASourceChangeEventOccurs.push({ actual: cached, expected: first });
    const lazy = await plugin.load.handler.call({}, lazyId);
    results.keepsTheLazyRegistryAvailableWhileMetadataIsCached.push(lazy);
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
    results.returnsUpdatedMetadataAfterASourceChangeEvent.push(second);
    results.replacesTheOriginalMetadataAfterCacheInvalidation.push({ actual: first, expected: second });
    results.invalidatesAllThreeVirtualRegistryModulesAfterASourceChange.push(invalidated.length);
  });

  afterAll(async () => {
    if (root) await rm(root, { recursive: true, force: true });
  });

  it("loads the original metadata before a source file changes", async () => {
    expect(results.loadsTheOriginalMetadataBeforeASourceFileChanges.length).toBeGreaterThan(0);
    for (const actual of results.loadsTheOriginalMetadataBeforeASourceFileChanges) {
      expect(actual).toMatch(/Original/);
    }
  });

  it("retains cached metadata until a source change event occurs", async () => {
    expect(results.retainsCachedMetadataUntilASourceChangeEventOccurs.length).toBeGreaterThan(0);
    for (const { actual, expected } of results.retainsCachedMetadataUntilASourceChangeEventOccurs) {
      expect(actual).toBe(expected);
    }
  });

  it("keeps the lazy registry available while metadata is cached", async () => {
    expect(results.keepsTheLazyRegistryAvailableWhileMetadataIsCached.length).toBeGreaterThan(0);
    for (const actual of results.keepsTheLazyRegistryAvailableWhileMetadataIsCached) {
      expect(actual).toMatch(/lazyPages/);
    }
  });

  it("returns updated metadata after a source change event", async () => {
    expect(results.returnsUpdatedMetadataAfterASourceChangeEvent.length).toBeGreaterThan(0);
    for (const actual of results.returnsUpdatedMetadataAfterASourceChangeEvent) {
      expect(actual).toMatch(/Updated/);
    }
  });

  it("replaces the original metadata after cache invalidation", async () => {
    expect(results.replacesTheOriginalMetadataAfterCacheInvalidation.length).toBeGreaterThan(0);
    for (const { actual, expected } of results.replacesTheOriginalMetadataAfterCacheInvalidation) {
      expect(actual).not.toBe(expected);
    }
  });

  it("invalidates all three virtual registry modules after a source change", async () => {
    expect(results.invalidatesAllThreeVirtualRegistryModulesAfterASourceChange.length).toBeGreaterThan(0);
    for (const actual of results.invalidatesAllThreeVirtualRegistryModulesAfterASourceChange) {
      expect(actual).toBe(3);
    }
  });
});
