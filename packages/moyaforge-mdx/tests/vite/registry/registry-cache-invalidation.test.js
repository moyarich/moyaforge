import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { readMetadataExport } from "../helpers/read-metadata-export.js";
import { mdxRegistryPlugin } from "../../../dist/vite/plugin.js";

describe("registry cache invalidation", () => {
  it("virtual registries share discovery while reloading after source changes", async () => {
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
      expect(first).toMatch(/Original/);
      await writeFile(file, "---\ntitle: Updated\n---\n# Updated");
      // Discovery is cached across module loads until Vite invalidates it.
      const cached = await plugin.load.handler.call({}, metadataId);
      expect(cached).toBe(first);
      expect(await plugin.load.handler.call({}, lazyId)).toMatch(/lazyPages/);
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
      expect(second).toMatch(/Updated/);
      expect(first).not.toBe(second);
      expect(invalidated.length).toBe(3);
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });
});
