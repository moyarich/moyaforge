import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "vitest";
import {
  createPreviewCodeRegistry,
  createPreviewCodePlugin,
  resolvePreviewCodeSource,
} from "../../../dist/vite/plugin.js";

const sources = { docs: { base: "docs" } };

test("component root watcher updates virtual module entries after additions and removals", async () => {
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
    assert.deepEqual(watched, [join(root, "shared")]);

    const resolveAdded = () =>
      resolvePreviewCodeSource({
        context,
        authoredFile: page,
        reference: "../shared/Added.tsx",
      });
    console.log("Before addition:", resolveAdded());
    assert.equal(resolveAdded(), undefined);
    await writeFile(added, "export default () => null;");
    listeners.get("add")(added);
    assert.equal(resolveAdded(), "component-root-0/Added.tsx");

    const moduleId = plugin.resolveId(
      "virtual:moyaforge-mdx/preview-code-components",
    );
    const afterAdd = await plugin.load.handler(moduleId);
    console.log("After addition:", resolveAdded());
    assert.match(afterAdd, /Added\.tsx/);
    await rm(added);
    listeners.get("unlink")(added);
    assert.equal(resolveAdded(), undefined);
    const afterRemove = await plugin.load.handler(moduleId);
    console.log("After removal:", resolveAdded());
    console.log("Invalidated modules:", invalidations);
    console.log("Reload messages:", messages);
    assert.doesNotMatch(afterRemove, /Added\.tsx/);
    assert.equal(invalidations.length, 4);
    assert.deepEqual(messages, [
      { type: "full-reload" },
      { type: "full-reload" },
    ]);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
