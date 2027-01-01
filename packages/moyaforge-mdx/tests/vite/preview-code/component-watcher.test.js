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
  const checks = {
    registersTheSharedComponentDirectoryWithTheViteWatcher: [],
    doesNotResolveAComponentBeforeItsFileIsAdded: [],
    resolvesANewlyAddedComponentAfterAWatcherEvent: [],
    includesANewlyAddedComponentInTheVirtualModule: [],
    stopsResolvingAComponentAfterItsFileIsRemoved: [],
    removesDeletedComponentsFromTheVirtualModule: [],
    invalidatesFourVirtualModuleEntriesAcrossAdditionAndRemoval: [],
    requestsAFullReloadAfterBothAdditionAndRemoval: [],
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
    checks.registersTheSharedComponentDirectoryWithTheViteWatcher.push(async () => {
      expect(watched).toEqual([join(root, "shared")]);
    });

    const resolveAdded = () =>
      resolvePreviewCodeSource({
        context,
        authoredFile: page,
        reference: "../shared/Added.tsx",
      });
    console.log("Before addition:", resolveAdded());
    const resolved2 = resolveAdded();
    checks.doesNotResolveAComponentBeforeItsFileIsAdded.push(async () => {
      expect(resolved2).toBe(undefined);
    });
    await writeFile(added, "export default () => null;");
    listeners.get("add")(added);
    const resolved3 = resolveAdded();
    checks.resolvesANewlyAddedComponentAfterAWatcherEvent.push(async () => {
      expect(resolved3).toBe("component-root-0/Added.tsx");
    });

    const moduleId = plugin.resolveId(
      "virtual:moyaforge-mdx/preview-code-components",
    );
    const afterAdd = await plugin.load.handler(moduleId);
    console.log("After addition:", resolveAdded());
    checks.includesANewlyAddedComponentInTheVirtualModule.push(async () => {
      expect(afterAdd).toMatch(/Added\.tsx/);
    });
    await rm(added);
    listeners.get("unlink")(added);
    const resolved5 = resolveAdded();
    checks.stopsResolvingAComponentAfterItsFileIsRemoved.push(async () => {
      expect(resolved5).toBe(undefined);
    });
    const afterRemove = await plugin.load.handler(moduleId);
    console.log("After removal:", resolveAdded());
    console.log("Invalidated modules:", invalidations);
    console.log("Reload messages:", messages);
    checks.removesDeletedComponentsFromTheVirtualModule.push(async () => {
      expect(afterRemove).not.toMatch(/Added\.tsx/);
    });
    checks.invalidatesFourVirtualModuleEntriesAcrossAdditionAndRemoval.push(async () => {
      expect(invalidations.length).toBe(4);
    });
    checks.requestsAFullReloadAfterBothAdditionAndRemoval.push(async () => {
      expect(messages).toEqual([
        { type: "full-reload" },
        { type: "full-reload" },
      ]);
    });
  });

  afterAll(async () => {
    if (root) await rm(root, { recursive: true, force: true });
  });

  it("registers the shared component directory with the Vite watcher", async () => {
    expect(checks.registersTheSharedComponentDirectoryWithTheViteWatcher.length).toBeGreaterThan(0);
    for (const check of checks.registersTheSharedComponentDirectoryWithTheViteWatcher) await check();
  });

  it("does not resolve a component before its file is added", async () => {
    expect(checks.doesNotResolveAComponentBeforeItsFileIsAdded.length).toBeGreaterThan(0);
    for (const check of checks.doesNotResolveAComponentBeforeItsFileIsAdded) await check();
  });

  it("resolves a newly added component after a watcher event", async () => {
    expect(checks.resolvesANewlyAddedComponentAfterAWatcherEvent.length).toBeGreaterThan(0);
    for (const check of checks.resolvesANewlyAddedComponentAfterAWatcherEvent) await check();
  });

  it("includes a newly added component in the virtual module", async () => {
    expect(checks.includesANewlyAddedComponentInTheVirtualModule.length).toBeGreaterThan(0);
    for (const check of checks.includesANewlyAddedComponentInTheVirtualModule) await check();
  });

  it("stops resolving a component after its file is removed", async () => {
    expect(checks.stopsResolvingAComponentAfterItsFileIsRemoved.length).toBeGreaterThan(0);
    for (const check of checks.stopsResolvingAComponentAfterItsFileIsRemoved) await check();
  });

  it("removes deleted components from the virtual module", async () => {
    expect(checks.removesDeletedComponentsFromTheVirtualModule.length).toBeGreaterThan(0);
    for (const check of checks.removesDeletedComponentsFromTheVirtualModule) await check();
  });

  it("invalidates four virtual module entries across addition and removal", async () => {
    expect(checks.invalidatesFourVirtualModuleEntriesAcrossAdditionAndRemoval.length).toBeGreaterThan(0);
    for (const check of checks.invalidatesFourVirtualModuleEntriesAcrossAdditionAndRemoval) await check();
  });

  it("requests a full reload after both addition and removal", async () => {
    expect(checks.requestsAFullReloadAfterBothAdditionAndRemoval.length).toBeGreaterThan(0);
    for (const check of checks.requestsAFullReloadAfterBothAdditionAndRemoval) await check();
  });
});
