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
  it.each([
    "registers the shared component directory with the Vite watcher",
    "does not resolve a component before its file is added",
    "resolves a newly added component after a watcher event",
    "includes a newly added component in the virtual module",
    "stops resolving a component after its file is removed",
    "removes deleted components from the virtual module",
    "invalidates four virtual module entries across addition and removal",
    "requests a full reload after both addition and removal",
  ])("%s", async (behavior) => {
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
      if (behavior === "registers the shared component directory with the Vite watcher") {
        expect(watched).toEqual([join(root, "shared")]);
      }

      const resolveAdded = () =>
        resolvePreviewCodeSource({
          context,
          authoredFile: page,
          reference: "../shared/Added.tsx",
        });
      console.log("Before addition:", resolveAdded());
      if (behavior === "does not resolve a component before its file is added") {
        expect(resolveAdded()).toBe(undefined);
      }
      await writeFile(added, "export default () => null;");
      listeners.get("add")(added);
      if (behavior === "resolves a newly added component after a watcher event") {
        expect(resolveAdded()).toBe("component-root-0/Added.tsx");
      }

      const moduleId = plugin.resolveId(
        "virtual:moyaforge-mdx/preview-code-components",
      );
      const afterAdd = await plugin.load.handler(moduleId);
      console.log("After addition:", resolveAdded());
      if (behavior === "includes a newly added component in the virtual module") {
        expect(afterAdd).toMatch(/Added\.tsx/);
      }
      await rm(added);
      listeners.get("unlink")(added);
      if (behavior === "stops resolving a component after its file is removed") {
        expect(resolveAdded()).toBe(undefined);
      }
      const afterRemove = await plugin.load.handler(moduleId);
      console.log("After removal:", resolveAdded());
      console.log("Invalidated modules:", invalidations);
      console.log("Reload messages:", messages);
      if (behavior === "removes deleted components from the virtual module") {
        expect(afterRemove).not.toMatch(/Added\.tsx/);
      }
      if (behavior === "invalidates four virtual module entries across addition and removal") {
        expect(invalidations.length).toBe(4);
      }
      if (behavior === "requests a full reload after both addition and removal") {
        expect(messages).toEqual([
          { type: "full-reload" },
          { type: "full-reload" },
        ]);
      }
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });
});
