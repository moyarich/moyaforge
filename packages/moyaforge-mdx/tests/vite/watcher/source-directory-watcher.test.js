import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { readMetadataExport } from "../helpers/read-metadata-export.js";
import { mdxRegistryPlugin } from "../../../dist/vite/plugin.js";

describe("source directory watcher", () => {
  it.each([
    "initial heading",
    "updated heading",
    "single reload",
  ])("%s", async (behavior) => {
    const root = await mkdtemp(join(tmpdir(), "moyaforge-dir-watch-"));
    try {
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

      if (behavior === "initial heading") {
        expect(first).toMatch(/First/);
      }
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
      if (behavior === "updated heading") {
        expect(second).toMatch(/Second/);
      }
      if (behavior === "single reload") {
        expect(reloads).toBe(1);
      }
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });
});
