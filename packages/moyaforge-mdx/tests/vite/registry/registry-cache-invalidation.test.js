import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { readMetadataExport } from "../helpers/read-metadata-export.js";
import { mdxRegistryPlugin } from "../../../dist/vite/plugin.js";

describe("registry cache invalidation", () => {
  it.each([
    "original metadata",
    "cached metadata retained",
    "lazy registry available",
    "updated metadata",
    "metadata changed",
    "three modules invalidated",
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
      if (behavior === "original metadata") {
        expect(first).toMatch(/Original/);
      }
      await writeFile(file, "---\ntitle: Updated\n---\n# Updated");
      // Discovery is cached across module loads until Vite invalidates it.
      const cached = await plugin.load.handler.call({}, metadataId);
      if (behavior === "cached metadata retained") {
        expect(cached).toBe(first);
      }
      if (behavior === "lazy registry available") {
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
      if (behavior === "updated metadata") {
        expect(second).toMatch(/Updated/);
      }
      if (behavior === "metadata changed") {
        expect(first).not.toBe(second);
      }
      if (behavior === "three modules invalidated") {
        expect(invalidated.length).toBe(3);
      }
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });
});
