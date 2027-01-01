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
    results.registersTheSharedComponentDirectoryWithTheViteWatcher.push({ actual: watched, expected: [join(root, "shared")] });

    const resolveAdded = () =>
      resolvePreviewCodeSource({
        context,
        authoredFile: page,
        reference: "../shared/Added.tsx",
      });
    console.log("Before addition:", resolveAdded());
    const resolved2 = resolveAdded();
    results.doesNotResolveAComponentBeforeItsFileIsAdded.push(resolved2);
    await writeFile(added, "export default () => null;");
    listeners.get("add")(added);
    const resolved3 = resolveAdded();
    results.resolvesANewlyAddedComponentAfterAWatcherEvent.push(resolved3);

    const moduleId = plugin.resolveId(
      "virtual:moyaforge-mdx/preview-code-components",
    );
    const afterAdd = await plugin.load.handler(moduleId);
    console.log("After addition:", resolveAdded());
    results.includesANewlyAddedComponentInTheVirtualModule.push(afterAdd);
    await rm(added);
    listeners.get("unlink")(added);
    const resolved5 = resolveAdded();
    results.stopsResolvingAComponentAfterItsFileIsRemoved.push(resolved5);
    const afterRemove = await plugin.load.handler(moduleId);
    console.log("After removal:", resolveAdded());
    console.log("Invalidated modules:", invalidations);
    console.log("Reload messages:", messages);
    results.removesDeletedComponentsFromTheVirtualModule.push(afterRemove);
    results.invalidatesFourVirtualModuleEntriesAcrossAdditionAndRemoval.push(invalidations.length);
    results.requestsAFullReloadAfterBothAdditionAndRemoval.push(messages);
  });

  afterAll(async () => {
    if (root) await rm(root, { recursive: true, force: true });
  });

  it("registers the shared component directory with the Vite watcher", async () => {
    expect(results.registersTheSharedComponentDirectoryWithTheViteWatcher.length).toBeGreaterThan(0);
    for (const { actual, expected } of results.registersTheSharedComponentDirectoryWithTheViteWatcher) {
      expect(actual).toEqual(expected);
    }
  });

  it("does not resolve a component before its file is added", async () => {
    expect(results.doesNotResolveAComponentBeforeItsFileIsAdded.length).toBeGreaterThan(0);
    for (const actual of results.doesNotResolveAComponentBeforeItsFileIsAdded) {
      expect(actual).toBe(undefined);
    }
  });

  it("resolves a newly added component after a watcher event", async () => {
    expect(results.resolvesANewlyAddedComponentAfterAWatcherEvent.length).toBeGreaterThan(0);
    for (const actual of results.resolvesANewlyAddedComponentAfterAWatcherEvent) {
      expect(actual).toBe("component-root-0/Added.tsx");
    }
  });

  it("includes a newly added component in the virtual module", async () => {
    expect(results.includesANewlyAddedComponentInTheVirtualModule.length).toBeGreaterThan(0);
    for (const actual of results.includesANewlyAddedComponentInTheVirtualModule) {
      expect(actual).toMatch(/Added\.tsx/);
    }
  });

  it("stops resolving a component after its file is removed", async () => {
    expect(results.stopsResolvingAComponentAfterItsFileIsRemoved.length).toBeGreaterThan(0);
    for (const actual of results.stopsResolvingAComponentAfterItsFileIsRemoved) {
      expect(actual).toBe(undefined);
    }
  });

  it("removes deleted components from the virtual module", async () => {
    expect(results.removesDeletedComponentsFromTheVirtualModule.length).toBeGreaterThan(0);
    for (const actual of results.removesDeletedComponentsFromTheVirtualModule) {
      expect(actual).not.toMatch(/Added\.tsx/);
    }
  });

  it("invalidates four virtual module entries across addition and removal", async () => {
    expect(results.invalidatesFourVirtualModuleEntriesAcrossAdditionAndRemoval.length).toBeGreaterThan(0);
    for (const actual of results.invalidatesFourVirtualModuleEntriesAcrossAdditionAndRemoval) {
      expect(actual).toBe(4);
    }
  });

  it("requests a full reload after both addition and removal", async () => {
    expect(results.requestsAFullReloadAfterBothAdditionAndRemoval.length).toBeGreaterThan(0);
    for (const actual of results.requestsAFullReloadAfterBothAdditionAndRemoval) {
      expect(actual).toEqual([
        { type: "full-reload" },
        { type: "full-reload" },
      ]);
    }
  });
});
