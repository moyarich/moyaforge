import { expect, test } from "vitest";
import { readdir, readFile } from "node:fs/promises";
import { resolve, join } from "node:path";

const root = resolve(import.meta.dirname, "../..");

async function* sources(directory: string): AsyncGenerator<string> {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) yield* sources(path);
    else if (entry.isFile() && (entry.name.endsWith(".ts") || entry.name.endsWith(".tsx")))
      yield path;
  }
}

test("core and UI packages remain independent", async () => {
  const core = JSON.parse(
    await readFile(join(root, "packages/moyaforge/package.json"), "utf8"),
  );
  const ui = JSON.parse(
    await readFile(join(root, "packages/moyaforge-ui/package.json"), "utf8"),
  );
  const dependencyNames = (manifest: typeof core) =>
    Object.keys({
      ...manifest.dependencies,
      ...manifest.peerDependencies,
      ...manifest.devDependencies,
    });
  expect(dependencyNames(core)).not.toContain("@moyarich/moyaforge-ui");
  expect(dependencyNames(ui)).not.toContain("@moyarich/moyaforge");
  for (const name of ["react", "react-dom", "react-router-dom", "lucide-react"])
    expect(dependencyNames(core)).not.toContain(name);
  for await (const path of sources(join(root, "packages/moyaforge/src"))) {
    expect(path.endsWith(".tsx"), path).toBe(false);
    const content = await readFile(path, "utf8");
    for (const name of ["react", "react-dom", "react-router-dom"])
      expect(content, path).not.toContain(`from "${name}"`);
  }
  for await (const path of sources(join(root, "packages/moyaforge-ui/src"))) {
    const content = await readFile(path, "utf8");
    expect(content, path).not.toContain('from "@moyarich/moyaforge"');
    expect(content, path).not.toContain("from '@moyarich/moyaforge'");
  }
});
