import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { readMetadataExport } from "../helpers/read-metadata-export.js";
import { mdxRegistryPlugin } from "../../../dist/vite/plugin.js";

describe("source directory watcher", () => {
  let root;
  const results = {
    original: undefined,
    updated: undefined,
    reloadCount: undefined,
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

    results.original = first;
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
    console.log("A source directory change refreshes the discovered page metadata. Compare the heading before and after the event.");
    console.log("Headings:", {
      before: readMetadataExport(first, "headings")["docs/page.mdx"],
      after: readMetadataExport(second, "headings")["docs/page.mdx"],
    });
    console.log("The reload count records browser reload requests triggered by the source directory change.");
    console.log("Reload count:", reloads);
    results.updated = second;
    results.reloadCount = reloads;
  });

  afterAll(async () => {
    if (root) await rm(root, { recursive: true, force: true });
  });

  it("loads the initial heading before a directory change event", () => {
    expect(results.original).toMatch(/First/);
  });

  it("refreshes the heading after a source directory change event", () => {
    expect(results.updated).toMatch(/Second/);
  });

  it("requests exactly one reload after a source directory change", () => {
    expect(results.reloadCount).toBe(1);
  });
});
