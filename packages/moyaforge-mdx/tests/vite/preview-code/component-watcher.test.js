import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  createPreviewCodeRegistry,
  createPreviewCodePlugin,
  resolvePreviewCodeSource,
} from "../../../dist/vite/plugin.js";

const sources = { docs: { base: "docs" } };

describe("component watcher", () => {
  it("component root watcher updates virtual module entries after additions and removals", async () => {
    const root = await mkdtemp(join(tmpdir(), "moyaforge-preview-watch-"));
    try {
      await mkdir(join(root, "docs"), { recursive: true });
      await mkdir(join(root, "shared"), { recursive: true });
      const page = join(root, "docs/page.mdx");
      const added = join(root, "shared/Added.tsx");
      await writeFile(page, "# Docs");
      const context = createPreviewCodeRegistry({
        root,
        sources,
        pages: [{ source: "docs", file: "page.mdx" }],
      });
      const plugin = createPreviewCodePlugin({
        codePreview: context,
        componentRoots: [...context.componentRoots, "shared"],
      });
      const listeners = new Map();
      const invalidations = [];
      const messages = [];
      const watched = [];
      plugin.configureServer({
        watcher: {
          add(paths) {
            watched.push(...paths);
          },
          on(event, listener) {
            listeners.set(event, listener);
          },
        },
        moduleGraph: {
          getModuleById(id) {
            return { id };
          },
          invalidateModule(module) {
            invalidations.push(module.id);
          },
        },
        ws: {
          send(message) {
            messages.push(message);
          },
        },
      });
      expect(watched).toEqual([join(root, "shared")]);

      const resolveAdded = () =>
        resolvePreviewCodeSource({
          context,
          authoredFile: page,
          reference: "../shared/Added.tsx",
        });
      console.log("Before addition:", resolveAdded());
      expect(resolveAdded()).toBe(undefined);
      await writeFile(added, "export default () => null;");
      listeners.get("add")(added);
      expect(resolveAdded()).toBe("component-root-0/Added.tsx");

      const moduleId = plugin.resolveId(
        "virtual:moyaforge-mdx/preview-code-components",
      );
      const afterAdd = await plugin.load.handler(moduleId);
      console.log("After addition:", resolveAdded());
      expect(afterAdd).toMatch(/Added\.tsx/);
      await rm(added);
      listeners.get("unlink")(added);
      expect(resolveAdded()).toBe(undefined);
      const afterRemove = await plugin.load.handler(moduleId);
      console.log("After removal:", resolveAdded());
      console.log("Invalidated modules:", invalidations);
      console.log("Reload messages:", messages);
      expect(afterRemove).not.toMatch(/Added\.tsx/);
      expect(invalidations.length).toBe(4);
      expect(messages).toEqual([
        { type: "full-reload" },
        { type: "full-reload" },
      ]);
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });
});
