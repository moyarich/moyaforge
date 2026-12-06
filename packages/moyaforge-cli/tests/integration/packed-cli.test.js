import { test, expect } from "vitest";
import { mkdtemp, mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";

const repository = resolve(import.meta.dirname, "../../../..");
const packageRoot = resolve(import.meta.dirname, "../..");

// Exercise the built package outside the repository so source files cannot mask
// broken bin paths, package exports, or template locations.
test("packed CLI runs init using only compiled files and packaged templates", async () => {
  const temporary = await mkdtemp(join(tmpdir(), "moyaforge-packed-cli-"));
  const run = (command, args, cwd = temporary) => {
    const result = spawnSync(command, args, { cwd, encoding: "utf8" });
    expect(result.status, `${result.stderr}\n${result.stdout}`).toBe(0);
    return result.stdout;
  };
  try {
    const metadata = JSON.parse(
      run(
        "npm",
        ["pack", "--ignore-scripts", "--json", "--pack-destination", temporary],
        packageRoot,
      ),
    );
    const packed = Array.isArray(metadata)
      ? metadata[0]
      : Object.values(metadata)[0];
    expect(packed.files.some((file) => file.path.startsWith("src/"))).toBe(
      false,
    );
    expect(
      packed.files.some((file) => file.path === "dist/index.d.ts"),
    ).toBe(true);
    expect(packed.files.some(file => file.path === "templates/base/package.json")).toBe(true);
    expect(packed.files.some(file => file.path === "dist/template-dependencies.json")).toBe(true);
    // Search augments the base Vite template, rather than replacing its MDX mapping.
    expect(packed.files.some(file => file.path === "templates/search/vite.config.ts")).toBe(false);
    run("tar", ["-xzf", join(temporary, packed.filename), "-C", temporary]);
    expect(
      packed.files.some((file) => file.path === "dist/cli.js"),
    ).toBe(true);
    const consumer = join(temporary, "consumer");
    await mkdir(consumer);
    run("npm", ["install", "--ignore-scripts", "--no-audit", "--no-fund",
      "--package-lock=false", join(temporary, packed.filename)], consumer);
    const cli = join(consumer, "node_modules/@moyarich/moyaforge-cli/dist/bin/moyaforge.js");
    const manifest = JSON.parse(
      await readFile(join(packageRoot, "package.json"), "utf8"),
    );
    expect(run(process.execPath, [cli, "--help"])).toContain(
      "Usage: moyaforge",
    );
    expect(run(process.execPath, [cli, "--version"]).trim()).toBe(
      manifest.version,
    );
    const hostManifest = await readFile(join(consumer, "package.json"), "utf8");
    run(process.execPath, [
      cli,
      "init",
      "--cwd",
      consumer,
      "--registry",
      repository,
      "--no-install",
    ]);
    expect(await readFile(join(consumer, "moyaforge/vite.config.ts"), "utf8")).toContain(
      "defineConfig",
    );
    expect(await readFile(join(consumer, "moyaforge/src/App.tsx"), "utf8")).not.toContain(
      "__UI__",
    );
    expect(await readFile(join(consumer, "package.json"), "utf8")).toBe(hostManifest);
    expect(await readFile(join(consumer, "moyaforge/package.json"), "utf8")).toContain("@moyarich/moyaforge-search-sqlite");
    expect(await readFile(join(consumer, "moyaforge/registry.config.ts"), "utf8")).toContain('base: "../docs"');
    expect((await stat(cli)).mode & 0o111).not.toBe(0);
    const programmatic = join(temporary, "programmatic");
    await mkdir(programmatic);
    await writeFile(join(consumer, "programmatic.mts"), `
import {
  createProject,
  planComponentInstallation,
  type InstallOptions,
} from "@moyarich/moyaforge-cli";

const options: InstallOptions = {
  cwd: ${JSON.stringify(programmatic)},
  registry: ${JSON.stringify(repository)},
  install: false,
};
if (typeof planComponentInstallation !== "function") throw new Error("Missing registry API");
await createProject({ ...options, dryRun: true });
export const create = () => createProject(options);
`);
    run(resolve(repository, "node_modules/.bin/tsc"), [
      "--ignoreConfig", "--noEmit", "--strict", "--skipLibCheck", "--module", "NodeNext",
      "programmatic.mts",
    ], consumer);
    run(process.execPath, ["programmatic.mts"], consumer);
    await expect(stat(join(programmatic, "moyaforge/vite.config.ts"))).rejects.toMatchObject({ code: "ENOENT" });
    run(process.execPath, ["--input-type=module", "-e", "await (await import('./programmatic.mts')).create()"], consumer);
    expect(await readFile(join(programmatic, "moyaforge/vite.config.ts"), "utf8")).toContain(
      "defineConfig",
    );
  } finally {
    await rm(temporary, { recursive: true, force: true });
  }
}, 30000);
