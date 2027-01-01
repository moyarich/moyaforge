import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { readMetadataExport } from "../helpers/read-metadata-export.js";
import { mdxRegistryPlugin } from "../../../dist/vite/plugin.js";

describe("registry cache invalidation", () => {
  it.each([
    "loads the original metadata before a source file changes",
    "retains cached metadata until a source change event occurs",
    "keeps the lazy registry available while metadata is cached",
    "returns updated metadata after a source change event",
    "replaces the original metadata after cache invalidation",
    "invalidates all three virtual registry modules after a source change",
  ])("%s", async (behavior) => {
    const root = await mkdtemp(join(tmpdir(), "moyaforge-registry-cache-"));
    try {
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
      if (behavior === "loads the original metadata before a source file changes") {
        expect(first).toMatch(/Original/);
      }
      await writeFile(file, "---\ntitle: Updated\n---\n# Updated");
      // Discovery is cached across module loads until Vite invalidates it.
      const cached = await plugin.load.handler.call({}, metadataId);
      if (behavior === "retains cached metadata until a source change event occurs") {
        expect(cached).toBe(first);
      }
      if (behavior === "keeps the lazy registry available while metadata is cached") {
        expect(await plugin.load.handler.call({}, lazyId)).toMatch(/lazyPages/);
      }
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
      if (behavior === "returns updated metadata after a source change event") {
        expect(second).toMatch(/Updated/);
      }
      if (behavior === "replaces the original metadata after cache invalidation") {
        expect(first).not.toBe(second);
      }
      if (behavior === "invalidates all three virtual registry modules after a source change") {
        expect(invalidated.length).toBe(3);
      }
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });
});
