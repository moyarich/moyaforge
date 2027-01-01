import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { summarizeRegistryImports } from "../helpers/summarize-registry-imports.js";
import { mdxRegistryPlugin } from "../../../dist/vite/plugin.js";

describe("canonical page modules", () => {
  let root;
  const checks = {
    includesCanonicalPagemdFilesInBothRegistryModules: [],
    includesCanonicalPagemdxFilesInBothRegistryModules: [],
    excludesREADMEAndNotesFilesFromBothRegistryModules: [],
  };

  beforeAll(async () => {
    root = await mkdtemp(join(tmpdir(), "moyaforge-pages-only-"));
    await mkdir(join(root, "docs", "01-guide"), { recursive: true });
    await writeFile(join(root, "docs", "page.md"), "# Home");
    await writeFile(join(root, "docs", "01-guide", "page.mdx"), "# Guide");
    await writeFile(join(root, "docs", "README.md"), "# Internal notes");
    await writeFile(
      join(root, "docs", "01-guide", "notes.mdx"),
      "# Not a page",
    );
    const plugin = mdxRegistryPlugin({
      root,
      registry: {
        sources: { docs: { base: "docs", include: ["**/*.md", "**/*.mdx"] } },
      },
    });
    for (const name of ["registry", "lazy-registry"]) {
      const id = plugin.resolveId.handler.call(
        {},
        `virtual:moyaforge-mdx/${name}`,
      );
      const code = await plugin.load.handler.call({}, id);
      console.log(name, summarizeRegistryImports(code, root));
      checks.includesCanonicalPagemdFilesInBothRegistryModules.push(async () => {
        expect(code).toMatch(/page\.md/);
      });
      checks.includesCanonicalPagemdxFilesInBothRegistryModules.push(async () => {
        expect(code).toMatch(/page\.mdx/);
      });
      checks.excludesREADMEAndNotesFilesFromBothRegistryModules.push(async () => {
        expect(code).not.toMatch(/README\.md|notes\.mdx/);
      });
    }
  });

  afterAll(async () => {
    if (root) await rm(root, { recursive: true, force: true });
  });

  it("includes canonical page.md files in both registry modules", async () => {
    expect(checks.includesCanonicalPagemdFilesInBothRegistryModules.length).toBeGreaterThan(0);
    for (const check of checks.includesCanonicalPagemdFilesInBothRegistryModules) await check();
  });

  it("includes canonical page.mdx files in both registry modules", async () => {
    expect(checks.includesCanonicalPagemdxFilesInBothRegistryModules.length).toBeGreaterThan(0);
    for (const check of checks.includesCanonicalPagemdxFilesInBothRegistryModules) await check();
  });

  it("excludes README and notes files from both registry modules", async () => {
    expect(checks.excludesREADMEAndNotesFilesFromBothRegistryModules.length).toBeGreaterThan(0);
    for (const check of checks.excludesREADMEAndNotesFilesFromBothRegistryModules) await check();
  });
});
