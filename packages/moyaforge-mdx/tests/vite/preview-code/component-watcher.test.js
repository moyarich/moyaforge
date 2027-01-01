import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  createPreviewCodeRegistry,
  createPreviewCodePlugin,
  resolvePreviewCodeSource,
} from "../../../dist/vite/plugin.js";

const sources = { docs: { base: "docs" } };

describe("component watcher", () => {
  let root;
  const results = {
    watched: undefined,
    beforeAdd: undefined,
    afterAddResolution: undefined,
    afterAddModule: undefined,
    afterRemoveResolution: undefined,
    afterRemoveModule: undefined,
    invalidatedCount: undefined,
    reloadMessages: undefined,
  };

  beforeAll(async () => {
    root = await mkdtemp(join(tmpdir(), "moyaforge-preview-watch-"));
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
    results.watched = { actual: watched, expected: [join(root, "shared")] };

    const resolveAdded = () =>
      resolvePreviewCodeSource({
        context,
        authoredFile: page,
        reference: "../shared/Added.tsx",
      });
    console.log("Before the component file exists, its preview reference cannot resolve.");
    console.log("Before addition:", resolveAdded());
    const resolved2 = resolveAdded();
    results.beforeAdd = resolved2;
    await writeFile(added, "export default () => null;");
    listeners.get("add")(added);
    const resolved3 = resolveAdded();
    results.afterAddResolution = resolved3;

    const moduleId = plugin.resolveId(
      "virtual:moyaforge-mdx/preview-code-components",
    );
    const afterAdd = await plugin.load.handler(moduleId);
    console.log("Adding the component file makes its preview reference resolvable after the watcher event.");
    console.log("After addition:", resolveAdded());
    results.afterAddModule = afterAdd;
    await rm(added);
    listeners.get("unlink")(added);
    const resolved5 = resolveAdded();
    results.afterRemoveResolution = resolved5;
    const afterRemove = await plugin.load.handler(moduleId);
    console.log("Removing the component file makes its preview reference unresolvable again.");
    console.log("After removal:", resolveAdded());
    console.log("Component additions and removals invalidate generated preview modules so stale imports are not retained.");
    console.log("Invalidated modules:", invalidations);
    console.log("Reload messages show the browser refresh requests caused by component additions and removals.");
    console.log("Reload messages:", messages);
    results.afterRemoveModule = afterRemove;
    results.invalidatedCount = invalidations.length;
    results.reloadMessages = messages;
  });

  afterAll(async () => {
    if (root) await rm(root, { recursive: true, force: true });
  });

  it("registers the shared component directory with the Vite watcher", () => {
    expect(results.watched.actual).toEqual(results.watched.expected);
  });

  it("does not resolve a component before its file is added", () => {
    expect(results.beforeAdd).toBe(undefined);
  });

  it("resolves a newly added component after a watcher event", () => {
    expect(results.afterAddResolution).toBe("component-root-0/Added.tsx");
  });

  it("includes a newly added component in the virtual module", () => {
    expect(results.afterAddModule).toMatch(/Added\.tsx/);
  });

  it("stops resolving a component after its file is removed", () => {
    expect(results.afterRemoveResolution).toBe(undefined);
  });

  it("removes deleted components from the virtual module", () => {
    expect(results.afterRemoveModule).not.toMatch(/Added\.tsx/);
  });

  it("invalidates four virtual module entries across addition and removal", () => {
    expect(results.invalidatedCount).toBe(4);
  });

  it("requests a full reload after both addition and removal", async () => {
    expect(results.reloadMessages).toEqual([
      { type: "full-reload" },
      { type: "full-reload" },
    ]);
  });
});
