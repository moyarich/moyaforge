import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { readMetadataExport } from "../helpers/read-metadata-export.js";
import { mdxRegistryPlugin } from "../../../dist/vite/plugin.js";

describe("source directory watcher", () => {
  let root;
  const results = {
    loadsTheInitialHeadingBeforeADirectoryChangeEvent: [],
    refreshesTheHeadingAfterASourceDirectoryChangeEvent: [],
    requestsExactlyOneReloadAfterASourceDirectoryChange: [],
  };

  beforeAll(async () => {
    root = await mkdtemp(join(tmpdir(), "moyaforge-dir-watch-"));
    const directory = join(root, "docs");
    await mkdir(directory);
    await writeFile(join(directory, "page.mdx"), "# First");
    const plugin = mdxRegistryPlugin({
      root,
      registry: {
        sources: { docs: { base: "docs", include: ["**/page.mdx"] } },
      },
    });
    const id = plugin.resolveId.handler("virtual:moyaforge-mdx/metadata");
    const first = await plugin.load.handler(id);

    results.loadsTheInitialHeadingBeforeADirectoryChangeEvent.push(first);
    let onChange;
    let reloads = 0;
    plugin.configureServer({
      watcher: {
        add() {},
        on(event, listener) {
          if (event === "change") onChange = listener;
        },
      },
      moduleGraph: {
        getModuleById() {
          return null;
        },
      },
      ws: {
        send() {
          reloads++;
        },
      },
    });
    await writeFile(join(directory, "page.mdx"), "# Second");
    onChange(directory);
    const second = await plugin.load.handler(id);
    console.log("Headings:", {
      before: readMetadataExport(first, "headings")["docs/page.mdx"],
      after: readMetadataExport(second, "headings")["docs/page.mdx"],
    });
    console.log("Reload count:", reloads);
    results.refreshesTheHeadingAfterASourceDirectoryChangeEvent.push(second);
    results.requestsExactlyOneReloadAfterASourceDirectoryChange.push(reloads);
  });

  afterAll(async () => {
    if (root) await rm(root, { recursive: true, force: true });
  });

  it("loads the initial heading before a directory change event", async () => {
    expect(results.loadsTheInitialHeadingBeforeADirectoryChangeEvent.length).toBeGreaterThan(0);
    for (const actual of results.loadsTheInitialHeadingBeforeADirectoryChangeEvent) {
      expect(actual).toMatch(/First/);
    }
  });

  it("refreshes the heading after a source directory change event", async () => {
    expect(results.refreshesTheHeadingAfterASourceDirectoryChangeEvent.length).toBeGreaterThan(0);
    for (const actual of results.refreshesTheHeadingAfterASourceDirectoryChangeEvent) {
      expect(actual).toMatch(/Second/);
    }
  });

  it("requests exactly one reload after a source directory change", async () => {
    expect(results.requestsExactlyOneReloadAfterASourceDirectoryChange.length).toBeGreaterThan(0);
    for (const actual of results.requestsExactlyOneReloadAfterASourceDirectoryChange) {
      expect(actual).toBe(1);
    }
  });
});
