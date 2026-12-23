import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { resolve, dirname } from "node:path";
import { test } from "vitest";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const manifests = Object.fromEntries(
  await Promise.all(
    [
      "moyaforge",
      "moyaforge-mdx",
      "moyaforge-search-sqlite",
      "moyaforge-cli",
      "moyaforge-monaco",
      "moyaforge-ui",
    ].map(async (name) => [
      name,
      JSON.parse(
        await readFile(resolve(root, "packages", name, "package.json"), "utf8"),
      ),
    ]),
  ),
);

const allDeps = (manifest) => ({
  ...manifest.dependencies,
  ...manifest.devDependencies,
  ...manifest.peerDependencies,
  ...manifest.optionalDependencies,
});

test("headless packages remain UI independent and search consumes MDX metadata one-way", () => {
  for (const name of ["moyaforge-mdx", "moyaforge-search-sqlite"]) {
    const dependencies = allDeps(manifests[name]);
    assert.equal(dependencies["@moyarich/moyaforge"], undefined, name);
    assert.equal(dependencies["@moyarich/console"], undefined, name);
    assert.equal(dependencies.react, undefined, name);
  }
  assert.ok(
    manifests["moyaforge-search-sqlite"].peerDependencies?.[
      "@moyarich/moyaforge-mdx"
    ],
    "Search must declare its MDX metadata dependency",
  );
  assert.equal(
    allDeps(manifests["moyaforge-mdx"])["@moyarich/moyaforge-search-sqlite"],
    undefined,
  );
});

test("published package export targets and command entry points exist after builds", async () => {
  for (const [name, manifest] of Object.entries(manifests)) {
    if (name === "moyaforge-ui") continue; // Wildcard exports are checked by UI tests.
    const entries = Object.values(manifest.exports ?? {}).flatMap((value) =>
      typeof value === "string" ? [value] : Object.values(value),
    );
    const bins =
      typeof manifest.bin === "string"
        ? [manifest.bin]
        : Object.values(manifest.bin ?? {});
    for (const target of [...entries, ...bins]) {
      const location = resolve(root, "packages", name, target);
      assert.ok(
        location.startsWith(resolve(root, "packages", name) + "/"),
        target,
      );
      const file = await stat(location);
      assert.ok(file.isFile(), `${name}: missing published entry ${target}`);
    }
  }
});

test("installer ownership and optional editor peers stay outside basic UI installs", () => {
  assert.equal(manifests.moyaforge.bin, undefined);
  assert.equal(
    manifests["moyaforge-cli"].bin.moyaforge,
    "./dist/bin/moyaforge.js",
  );
  assert.deepEqual(Object.keys(manifests["moyaforge-cli"].dependencies ?? {}), [
    "commander",
  ]);
  for (const name of [
    "@moyarich/moyaforge-monaco",
    "@monaco-editor/react",
    "@typefox/monaco-editor-react",
    "monaco-languageclient",
    "@moyarich/console",
    "@mdx-js/react",
  ]) {
    assert.equal(allDeps(manifests.moyaforge)[name], undefined, name);
  }
});

test("shared workspace integrations use compatible application-owned peers", () => {
  const mdx = "@moyarich/moyaforge-mdx";
  for (const name of ["moyaforge", "moyaforge-search-sqlite"]) {
    const manifest = manifests[name];
    assert.equal(manifest.dependencies?.[mdx], undefined);
    const version = manifests["moyaforge-mdx"].version;
    assert.match(version, /^0\.1\.\d+$/);
    assert.equal(manifest.devDependencies[mdx], "*");
    const range = manifest.peerDependencies[mdx];
    assert.match(range, /^\^0\.1\.\d+$/);
    assert.ok(
      Number(version.split(".")[2]) >= Number(range.split(".")[2]),
      `${name}: ${range} excludes ${version}`,
    );
  }
  assert.equal(
    manifests.moyaforge.peerDependenciesMeta?.[mdx]?.optional,
    undefined,
  );
  assert.equal(
    manifests["moyaforge-search-sqlite"].peerDependenciesMeta[mdx].optional,
    true,
  );
  assert.equal(
    manifests["moyaforge-ui"].peerDependenciesMeta["@moyarich/moyaforge-monaco"]
      .optional,
    true,
  );
  for (const manifest of Object.values(manifests)) {
    for (const section of [
      "dependencies",
      "peerDependencies",
      "optionalDependencies",
    ]) {
      for (const [name, range] of Object.entries(manifest[section] ?? {})) {
        if (name.startsWith("@moyarich/moyaforge")) {
          assert.match(range, /^\^\d+\.\d+\.\d+/, `${manifest.name}: ${name}`);
        }
      }
    }
  }
});

test("package changelogs match their declared release versions", async () => {
  for (const [name, manifest] of Object.entries(manifests)) {
    const changelog = await readFile(
      resolve(root, "packages", name, "CHANGELOG.md"),
      "utf8",
    );
    const headings = changelog
      .split("\n")
      .filter((line) => line.startsWith("## ["))
      .map((line) => line.slice(0, line.indexOf("]") + 1));
    const version = manifest.version;
    const tag = encodeURIComponent(`${manifest.name}@${version}`);

    assert.equal(
      headings[0],
      "## [Unreleased]",
      `${name}: missing Unreleased heading`,
    );
    assert.equal(
      headings[1],
      `## [${version}]`,
      `${name}: most recent release notes must match package.json`,
    );
    assert.ok(
      changelog.includes(
        `[Unreleased]: https://github.com/moyarich/moyaforge/compare/${tag}...HEAD`,
      ),
      `${name}: Unreleased comparison must start from the current version`,
    );
    assert.ok(
      changelog.includes(
        `[${version}]: https://github.com/moyarich/moyaforge/compare/`,
      ),
      `${name}: missing current release comparison link`,
    );
  }
});
