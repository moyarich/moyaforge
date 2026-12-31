import { test, expect } from "vitest";
import { readFile } from "node:fs/promises";

test("published framework exports contain no legacy UI entry points", async () => {
  const manifest = JSON.parse(
    await readFile(new URL("../../package.json", import.meta.url), "utf8"),
  );
  expect(Object.keys(manifest.exports)).toEqual(["."]);
  expect(manifest.peerDependencies ?? {}).not.toHaveProperty("react");
  expect(manifest.peerDependencies ?? {}).not.toHaveProperty("react-router-dom");
  for (const entry of Object.values(manifest.exports)) {
    expect(entry.import).toMatch(/^\.\/dist\/.*\.js$/);
    expect(entry.types).toMatch(/^\.\/dist\/.*\.d\.ts$/);
  }
});
