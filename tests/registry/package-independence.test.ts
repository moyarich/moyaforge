import { expect, test } from "vitest";
import { readdir, readFile } from "node:fs/promises";
import { resolve, join } from "node:path";

const root = resolve(import.meta.dirname, "../..");
async function* sources(directory: string): AsyncGenerator<string> {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) yield* sources(path);
    else if (entry.isFile() && /\\.(?:ts|tsx)$/.test(entry.name)) yield path;
  }
}

test("core and UI packages remain independent", async () => {
  const core = JSON.parse(await readFile(join(root, "packages/moyaforge/package.json"), "utf8"));
  const ui = JSON.parse(await readFile(join(root, "packages/moyaforge-ui/package.json"), "utf8"));
  const dependencyNames = (manifest: typeof core) => Object.keys({
    ...manifest.dependencies,
    ...manifest.peerDependencies,
    ...manifest.devDependencies,
  });
  expect(dependencyNames(core)).not.toContain("@moyarich/moyaforge-ui");
  expect(dependencyNames(ui)).not.toContain("@moyarich/moyaforge");
  expect(dependencyNames(core)).not.toContain("react");
  expect(dependencyNames(core)).not.toContain("react-dom");
  expect(dependencyNames(core)).not.toContain("react-router-dom");
  for await (const path of sources(join(root, "packages/moyaforge/src"))) {
    expect(path.endsWith(".tsx"), path).toBe(false);
    const text = await readFile(path, "utf8");
    expect(text, path).not.toMatch(/from ["'](?:react|react-dom|react-router-dom)(?:\\/[^"']*)?["']/);
  }
  for await (const path of sources(join(root, "packages/moyaforge-ui/src"))) {
    const text = await readFile(path, "utf8");
    expect(text, path).not.toMatch(/["']@moyarich\\/moyaforge(?:["'/]|$)/);
  }
});
