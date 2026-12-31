import { afterEach, expect, test } from "vitest";
import {
  mkdtemp,
  readFile,
  writeFile,
  mkdir,
  rm,
  symlink,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, relative, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { planComponentInstallation, resolveItems } from "../../src/index.ts";

const repository = resolve(import.meta.dirname, "../../../..");
const cli = resolve(import.meta.dirname, "../../dist/bin/moyaforge.js");
const temporary = [];
afterEach(async () => {
  for (const path of temporary.splice(0))
    await rm(path, { recursive: true, force: true });
});
async function project() {
  const path = await mkdtemp(join(tmpdir(), "moyaforge-cli-test-"));
  temporary.push(path);
  return path;
}
function run(root, ...args) {
  return spawnSync(
    process.execPath,
    [cli, ...args, "--cwd", root, "--registry", repository],
    { encoding: "utf8" },
  );
}
const read = (root, path) => readFile(join(root, path), "utf8");

test("dry-run plans registry dependencies without writing files", async () => {
  const root = await project();
  const result = run(root, "add", "code-group", "--dry-run");
  expect(result.status).toBe(0);
  expect(result.stdout).toContain("CodeBlock/CodeBlock.tsx");
  expect(result.stdout).not.toContain("Monaco");
  await expect(
    read(root, "src/components/ui/CodeGroup/CodeGroup.css"),
  ).rejects.toThrow();
});
test("source installation is canonical, preserves edits, shows diffs, and explicitly overwrites", async () => {
  const root = await project();
  expect(run(root, "add", "code-group", "--no-install").status).toBe(0);
  const path = "src/components/ui/CodeGroup/CodeGroup.tsx";
  const original = await read(root, path);
  expect(original).toBe(
    await read(
      repository,
      "packages/moyaforge-ui/src/components/CodeGroup/CodeGroup.tsx",
    ),
  );
  await writeFile(join(root, path), "// locally customized\n");
  const diff = run(root, "add", "code-group", "--dry-run", "--diff");
  expect(diff.stdout).toContain("--- current/");
  expect(diff.stdout).toContain("// locally customized");
  expect(run(root, "add", "code-group", "--no-install").status).toBe(0);
  expect(await read(root, path)).toBe("// locally customized\n");
  expect(
    run(root, "add", "code-group", "--no-install", "--overwrite").status,
  ).toBe(0);
  expect(await read(root, path)).toBe(original);
});
test("custom destinations retain portable relative imports", async () => {
  const root = await project();
  expect(
    run(root, "add", "docs-shell", "--path", "ui/docs", "--no-install").status,
  ).toBe(0);
  expect(await read(root, "ui/docs/DocsShell/DocsShell.tsx")).toContain(
    "./Layout/DocsLayout/DocsLayout.js",
  );
  expect(
    await read(root, "ui/docs/Layout/DocsLayout/DocsLayout.tsx"),
  ).toContain('import "./DocsLayout.css";');
  await expect(read(root, "ui/docs/docs-shell.css")).rejects.toThrow();
});
test("default init isolates the app and preserves host manifest", async () => {
  const root = await project();
  const host = JSON.stringify({ name: "host", scripts: { dev: "host" } });
  await writeFile(join(root, "package.json"), host);
  expect(run(root, "init", "--no-install").status).toBe(0);
  expect(await read(root, "package.json")).toBe(host);
  const manifest = JSON.parse(await read(root, "moyaforge/package.json"));
  expect(manifest.dependencies).toHaveProperty(
    "@moyarich/moyaforge-search-sqlite",
  );
  expect(await read(root, "moyaforge/registry.config.ts")).toContain(
    'base: "../docs"',
  );
  expect(await read(root, "moyaforge/src/App.tsx")).toContain("RegistryRoutes");
  expect(await read(root, "moyaforge/moyaforge.components.json")).toContain(
    "@/components/ui",
  );
  expect(await read(root, "docs/page.mdx")).toBeTruthy();
});
test("invalid items and dependency cycles fail before writes", async () => {
  const root = await project();
  expect(run(root, "add", "missing", "--no-install").status).toBe(1);
  expect(() =>
    resolveItems(
      {
        items: [
          { name: "a", registryDependencies: ["moyarich/moyaforge/b"] },
          { name: "b", registryDependencies: ["moyarich/moyaforge/a"] },
        ],
      },
      ["a"],
    ),
  ).toThrow(/cycle/);
});
test("registry targets cannot traverse directories or follow consumer symlinks", async () => {
  const root = await project();
  const outside = await project();
  await mkdir(join(root, "src"));
  await symlink(outside, join(root, "src/components"), "dir");
  await expect(
    planComponentInstallation({
      root,
      names: ["code-block"],
      registry: repository,
    }),
  ).rejects.toThrow(/symlink/);
  const malicious = await project();
  await writeFile(
    join(malicious, "registry.json"),
    JSON.stringify({
      items: [
        {
          name: "bad",
          files: [
            {
              path: "file.ts",
              target: "~/src/components/ui/../../package.json",
              content: "bad",
            },
          ],
        },
      ],
    }),
  );
  await expect(
    planComponentInstallation({
      root: outside,
      names: ["bad"],
      registry: malicious,
    }),
  ).rejects.toThrow(/Invalid component target/);
});

test("registry targets install directly under the configured component directory", async () => {
  const root = await project();
  const plan = await planComponentInstallation({
    root,
    names: ["code-block"],
    registry: repository,
  });
  expect(
    plan.files.some(
      (file) =>
        file.path === join(root, "src/components/ui/CodeBlock/CodeBlock.tsx"),
    ),
  ).toBe(true);
  expect(
    plan.files.every((file) => !file.path.includes("/ui/components/")),
  ).toBe(true);

  await writeFile(
    join(root, "moyaforge.components.json"),
    JSON.stringify({ aliases: { ui: "src/custom-components" } }),
  );
  expect(run(root, "add", "code-block", "--no-install").status).toBe(0);
  expect(
    await read(root, "src/custom-components/CodeBlock/CodeBlock.tsx"),
  ).toContain("CodeBlock");
});

test("monaco source installation copies its declared dependencies and shared assets without README files", async () => {
  const root = await project();
  const dry = run(root, "add", "monaco-editor-react", "--dry-run");
  expect(dry.status).toBe(0);
  expect(dry.stdout).toContain("@monaco-editor/react");
  expect(dry.stdout).toContain("monaco-editor");
  expect(dry.stdout).toContain("npm dependencies:");
  expect(dry.stdout).toContain("@monaco-editor/react@>=4");
  expect(dry.stdout).toContain("react@>=18");
  expect(dry.stdout).toContain("src/components/hooks/useEditorTheme.ts");
  expect(dry.stdout).toContain("src/components/styles/MonacoLoading.css");
  await expect(
    read(root, "src/components/ui/MonacoEditorReact/README.md"),
  ).rejects.toThrow();
  const installed = run(root, "add", "monaco-editor-react", "--no-install");
  expect(installed.status).toBe(0);
  expect(installed.stdout).toContain("src/components/styles/MonacoLoading.css");
  expect(await read(root, "src/components/hooks/useEditorTheme.ts")).toMatch(
    /\S/,
  );
  expect(await read(root, "src/components/styles/MonacoLoading.css")).toMatch(
    /\S/,
  );
  await expect(
    read(root, "src/components/ui/MonacoEditorReact/README.md"),
  ).rejects.toThrow();
});

test("shared registry utilities remain siblings of UI files, including custom destinations", async () => {
  const root = await project();
  const plan = await planComponentInstallation({
    root,
    names: ["docs-layout"],
    registry: repository,
  });
  expect(
    plan.files.some((file) => file.path.includes("src/components/utils/")),
  ).toBe(true);
  const custom = await planComponentInstallation({
    root,
    names: ["docs-layout"],
    registry: repository,
    path: "src/custom-components/ui",
  });
  expect(
    custom.files.some((file) =>
      file.path.includes("src/custom-components/utils/"),
    ),
  ).toBe(true);
  expect(
    custom.files.some((file) =>
      file.path.includes("src/custom-components/ui/"),
    ),
  ).toBe(true);
});

test("shared CSS and hooks remain siblings of custom UI destinations", async () => {
  const root = await project();
  const plan = await planComponentInstallation({
    root,
    names: ["monaco-editor-react"],
    registry: repository,
    path: "src/custom-components/ui",
  });
  const targets = plan.files.map((file) => file.path.replaceAll("\\", "/"));
  expect(
    targets.some((path) =>
      path.endsWith("/src/custom-components/styles/MonacoLoading.css"),
    ),
  ).toBe(true);
  expect(
    targets.some((path) =>
      path.endsWith("/src/custom-components/hooks/useEditorTheme.ts"),
    ),
  ).toBe(true);
});

test("init preserves existing nested documentation even with overwrite", async () => {
  const root = await project();
  await mkdir(join(root, "docs/nested"), { recursive: true });
  await writeFile(join(root, "docs/nested/custom.md"), "# User content");
  expect(run(root, "init", "--overwrite", "--no-install").status).toBe(0);
  expect(await read(root, "docs/nested/custom.md")).toBe("# User content");
  await expect(read(root, "docs/page.mdx")).rejects.toThrow();
});
test("custom app and docs directories with no starter docs", async () => {
  const root = await project();
  const result = run(
    root,
    "init",
    "--app-dir",
    "apps/site",
    "--docs-dir",
    "content",
    "--no-starter-docs",
    "--no-install",
  );
  expect(result.status, result.stderr).toBe(0);
  expect(await read(root, "apps/site/registry.config.ts")).toContain(
    'base: "../../content"',
  );
  await expect(read(root, "content/page.mdx")).rejects.toThrow();
  await expect(read(root, "package.json")).rejects.toThrow();
});

test("commander exposes subcommand help and validates template choices", async () => {
  const root = await project();
  const help = run(root, "init", "--help");
  expect(help.status).toBe(0);
  expect(help.stdout).toContain("--template");
  expect(help.stdout).toContain("--cwd");
  expect(help.stdout).toContain("--path");
  const removed = run(root, "create", "--no-install");
  expect(removed.status).not.toBe(0);
  expect(removed.stderr).toMatch(/unknown command/i);
  expect(help.stdout).toContain("--dry-run");
  const invalid = run(root, "init", "--template", "invalid", "--no-install");
  expect(invalid.status).not.toBe(0);
  expect(invalid.stderr).toMatch(/allowed choices/i);
});

test("Commander root assembles fresh, independently defined commands", async () => {
  const { createRootCliCommand } = await import("../../src/bin/cli.ts");
  const one = createRootCliCommand();
  const two = createRootCliCommand();
  expect(one).not.toBe(two);
  expect(one.commands.map((command) => command.name())).toEqual([
    "init",
    "add",
    "list",
    "dev",
    "preview",
  ]);
  expect(one.commands[1]).not.toBe(two.commands[1]);
});

test("starter preserves host dependencies and adds SQLite search by default", async () => {
  const root = await project();
  await writeFile(
    join(root, "package.json"),
    JSON.stringify({
      name: "consumer-app",
      version: "1.2.3",
      scripts: { dev: "custom-server" },
      dependencies: { react: "^18.3.1" },
    }),
  );
  expect(
    run(
      root,
      "init",
      "--app-dir",
      ".",
      "--template",
      "playground",
      "--no-install",
    ).status,
  ).toBe(0);
  const manifest = JSON.parse(await read(root, "package.json"));
  expect(manifest.name).toBe("consumer-app");
  expect(manifest.scripts.dev).toBe("custom-server");
  expect(manifest.dependencies.react).toBe("^18.3.1");
  expect(manifest.dependencies["react-dom"]).toBe("^18.3.1");
  expect(manifest.dependencies).not.toHaveProperty("@moyarich/moyaforge");
  expect(manifest.dependencies["@moyarich/moyaforge-search-sqlite"]).toBe(
    "^" +
      JSON.parse(
        await read(repository, "packages/moyaforge-search-sqlite/package.json"),
      ).version,
  );
});
test("playground init uses consumer-owned content and registry-installed components", async () => {
  const root = await project();
  const result = run(
    root,
    "init",
    "--app-dir",
    ".",
    "--template",
    "playground",
    "--no-install",
  );
  expect(result.status, result.stderr).toBe(0);
  const registry = await read(root, "registry.config.ts");
  expect(registry).toContain('base: "docs"');
  expect(registry).not.toContain("../../packages");
  const vite = await read(root, "vite.config.ts");
  expect(vite).toContain("createContentDiscovery");
  expect(vite).toContain("remarkRewriteSourceLinks");
  expect(vite).toContain("sqliteSearchPlugin");
  const app = await read(root, "src/App.tsx");
  expect(app).toContain("RegistryRoutes");
  expect(app).toContain("PlaygroundShell");
  expect(app).not.toContain("apps/playground");
  expect(
    await read(
      root,
      "src/components/ui/Layout/DocumentationSite/DocumentationSite.tsx",
    ),
  ).toContain("DocumentationSite");
  expect(await read(root, "src/components/ui/Sidebar/Sidebar.tsx")).toContain(
    "Sidebar",
  );
  expect(
    await read(root, "src/components/ui/CustomBlock/CustomBlock.tsx"),
  ).toContain("CustomBlock");
  const adapter = await read(root, "src/SearchAdapter.tsx");
  expect(adapter).toContain("searchPages");
  const manifest = JSON.parse(await read(root, "package.json"));
  expect(manifest.dependencies).not.toHaveProperty("@moyarich/moyaforge");
  expect(manifest.dependencies).toHaveProperty(
    "@moyarich/moyaforge-search-sqlite",
  );
  expect(manifest.devDependencies).toHaveProperty("shiki");
  const plain = await project();
  expect(
    run(
      plain,
      "init",
      "--app-dir",
      ".",
      "--template",
      "playground",
      "--no-search",
      "--no-install",
    ).status,
  ).toBe(0);
  const plainManifest = JSON.parse(await read(plain, "package.json"));
  expect(plainManifest.dependencies).not.toHaveProperty(
    "@moyarich/moyaforge-search-sqlite",
  );
  expect(plainManifest.dependencies["is-hotkey"]).toBe("^0.2.1");
  expect(await read(plain, "src/SearchAdapter.tsx")).not.toContain(
    "searchPages",
  );
  expect(await read(plain, "vite.config.ts")).not.toContain(
    "sqliteSearchPlugin",
  );
});

test("removed positive search flag is rejected", async () => {
  const root = await project();
  expect(run(root, "init", "--search", "--no-install").status).not.toBe(0);
});

test("existing starter supports opting out of SQLite search", async () => {
  const root = await project();
  expect(run(root, "init", "--no-search", "--no-install").status).toBe(0);
  const manifest = JSON.parse(await read(root, "moyaforge/package.json"));
  expect(manifest.dependencies).not.toHaveProperty(
    "@moyarich/moyaforge-search-sqlite",
  );
  expect(await read(root, "moyaforge/src/SearchAdapter.tsx")).not.toContain(
    "searchPages",
  );
  expect(await read(root, "moyaforge/vite.config.ts")).not.toContain(
    "sqliteSearchPlugin",
  );
});

test("both entry placements include Monaco integration", async () => {
  for (const template of ["playground", "existing"]) {
    const root = await project();
    expect(
      run(
        root,
        "init",
        "--app-dir",
        template === "existing" ? "moyaforge" : ".",
        "--no-install",
      ).status,
    ).toBe(0);
    const manifest = JSON.parse(
      await read(
        root,
        template === "existing" ? "moyaforge/package.json" : "package.json",
      ),
    );
    expect(manifest.devDependencies["@moyarich/moyaforge-monaco"]).toBe(
      "^" +
        JSON.parse(
          await read(repository, "packages/moyaforge-monaco/package.json"),
        ).version,
    );
    expect(manifest.devDependencies["@monaco-editor/react"]).toBe("^4.7.0");
    expect(manifest.devDependencies["monaco-editor"]).toBe("^0.58.0");
    expect(
      await read(
        root,
        template === "existing" ? "moyaforge/tsconfig.json" : "tsconfig.json",
      ),
    ).toContain("@moyarich/moyaforge-monaco/vite/react-types");
  }
});
test("custom documentation directories support relative and external absolute paths", async () => {
  for (const template of ["playground", "existing"]) {
    const root = await project();
    const external = await project();
    const docsDir =
      template === "playground" ? join(external, "content") : "src/docs";
    const result = run(
      root,
      "init",
      "--app-dir",
      template === "existing" ? "moyaforge" : ".",
      "--docs-dir",
      docsDir,
      "--no-install",
    );
    expect(result.status, result.stderr).toBe(0);
    const target = resolve(root, docsDir);
    expect(await read(target, "page.mdx")).toBeTruthy();
    await expect(read(root, "docs/page.mdx")).rejects.toThrow();
    const configRoot = template === "existing" ? join(root, "moyaforge") : root;
    const config = await read(configRoot, "registry.config.ts");
    expect(config).toContain(
      "base: " +
        JSON.stringify(relative(configRoot, target).replaceAll("\\", "/")),
    );
    if (template === "playground")
      expect(await read(target, "20-components/Greeting.tsx")).toContain(
        "Greeting",
      );
  }
});

test("custom documentation dry runs and existing edits are preserved", async () => {
  const root = await project();
  const external = await project();
  const docsDir = join(external, "content");
  expect(run(root, "init", "--docs-dir", docsDir, "--dry-run").status).toBe(0);
  await expect(read(docsDir, "page.mdx")).rejects.toThrow();
  await mkdir(docsDir);
  await writeFile(join(docsDir, "page.mdx"), "# Existing documentation\n");
  expect(run(root, "init", "--docs-dir", docsDir, "--no-install").status).toBe(
    0,
  );
  expect(await read(docsDir, "page.mdx")).toBe("# Existing documentation\n");
});

test("named registries resolve manifest and item endpoints with separate alias destinations", async () => {
  const root = await project();
  const custom = await project();
  await writeFile(
    join(custom, "badge.json"),
    JSON.stringify({
      name: "badge",
      files: [
        {
          path: "Badge.tsx",
          target: "~/src/components/ui/Badge/Badge.tsx",
          content:
            'import { helper } from "../../utils/helper.js"; export const badge = helper;',
        },
        {
          path: "helper.ts",
          target: "~/src/components/utils/helper.ts",
          content: "export const helper = 1;",
        },
      ],
    }),
  );
  await writeFile(
    join(root, "moyaforge.components.json"),
    JSON.stringify({
      aliases: { ui: "@/ui", utils: "@/lib" },
      registries: { "@custom": join(custom, "{name}.json") },
    }),
  );
  const result = run(root, "add", "@custom/badge", "--no-install");
  expect(result.status, result.stderr).toBe(0);
  expect(await read(root, "src/ui/Badge/Badge.tsx")).toContain(
    "../../lib/helper.js",
  );
  expect(await read(root, "src/lib/helper.ts")).toContain("helper");
});
test("old component configuration keys are rejected", async () => {
  const root = await project();
  await writeFile(
    join(root, "moyaforge.components.json"),
    JSON.stringify({ path: "src/ui" }),
  );
  const result = run(root, "add", "code-block", "--no-install");
  expect(result.status).not.toBe(0);
  expect(result.stderr).toContain("Unknown component configuration key");
});

test("scaffolded Vite and TypeScript aliases agree for custom component locations", async () => {
  for (const template of ["playground", "existing"]) {
    const root = await project();
    const app = template === "existing" ? join(root, "moyaforge") : root;
    await mkdir(app, { recursive: true });
    await writeFile(
      join(app, "moyaforge.components.json"),
      JSON.stringify({
        aliases: {
          components: "@/components",
          ui: "@/custom/ui",
          utils: "@/lib",
          hooks: "@/shared/hooks",
          styles: "assets/styles",
        },
      }),
    );
    const result = run(
      root,
      "init",
      "--app-dir",
      template === "existing" ? "moyaforge" : ".",
      "--no-install",
    );
    expect(result.status, result.stderr).toBe(0);
    const prefix = ".";
    const tsconfig = JSON.parse(await read(app, "tsconfig.json"));
    expect(tsconfig.compilerOptions.paths).toEqual({
      "@/*": [prefix + "/src/*"],
      "@/components/*": [prefix + "/src/components/*"],
      "@/ui/*": [prefix + "/src/custom/ui/*"],
      "@/utils/*": [prefix + "/src/lib/*"],
      "@/hooks/*": [prefix + "/src/shared/hooks/*"],
      "@/styles/*": [prefix + "/assets/styles/*"],
    });
    expect(tsconfig.include).toContain(prefix + "/src/custom/ui");
    const vite = await read(app, "vite.config.ts");
    const mappings = JSON.parse(
      /const importAliases = (\{[\s\S]*?\});/.exec(vite)[1],
    );
    for (const [key, value] of Object.entries(mappings))
      expect(tsconfig.compilerOptions.paths[key + "/*"]).toEqual([
        value + "/*",
      ]);
    expect(await read(app, "src/PlaygroundShell.tsx")).toContain(
      "@/ui/Layout/DocumentationSite",
    );
    expect(
      await read(
        app,
        "src/custom/ui/Layout/DocumentationSite/DocumentationSite.tsx",
      ),
    ).toContain("DocumentationSite");
  }
});

test("fresh scaffolds use the maintained workspace dependency ranges", async () => {
  const root = await project();
  const result = run(
    root,
    "init",
    "--app-dir",
    ".",
    "--template",
    "playground",
    "--no-install",
  );
  expect(result.status, result.stderr).toBe(0);
  const manifest = JSON.parse(await read(root, "package.json"));
  const playground = JSON.parse(
    await read(repository, "apps/playground/package.json"),
  );
  for (const name of [
    "react",
    "react-dom",
    "react-router-dom",
    "lucide-react",
  ]) {
    expect(manifest.dependencies[name]).toBe(playground.dependencies[name]);
  }
  for (const name of [
    "vite",
    "@vitejs/plugin-react",
    "typescript",
    "@types/node",
    "@shikijs/rehype",
  ]) {
    expect(manifest.devDependencies[name]).toBe(
      playground.devDependencies[name],
    );
  }
  for (const [name, version] of Object.entries({
    ...manifest.dependencies,
    ...manifest.devDependencies,
  })) {
    if (name.startsWith("@moyarich/moyaforge")) {
      const workspace = JSON.parse(
        await read(
          repository,
          "packages/" + name.split("/")[1] + "/package.json",
        ),
      );
      expect(version).toBe("^" + workspace.version);
    }
  }
  expect(manifest.dependencies).not.toHaveProperty("@moyarich/moyaforge-ui");
  expect(manifest.devDependencies).not.toHaveProperty("@moyarich/moyaforge-ui");
});

test("registry routing installs independently and scaffolds its local imports", async () => {
  const root = await project();
  const plan = await planComponentInstallation({
    root,
    names: ["registry-routes"],
    registry: repository,
  });
  expect(plan.items).toEqual(["registry-routes"]);
  expect(plan.files.map((file) => file.path)).toEqual(
    expect.arrayContaining([
      join(root, "src/routing/DocumentationLink.tsx"),
      join(root, "src/routing/useDocumentationHash.ts"),
    ]),
  );
  expect(plan.dependencies.some((name) =>
    name.startsWith("@moyarich/moyaforge@") ||
    name.startsWith("@moyarich/moyaforge-ui@"),
  )).toBe(false);
  expect(plan.files.some((file) => file.path === join(root, "src/routing/RegistryRoutes.tsx"))).toBe(true);
  expect(plan.files.some((file) => file.path === join(root, "src/routing/PageLoadBoundary.tsx"))).toBe(true);
  const generated = run(root, "init", "--app-dir", ".", "--no-install");
  expect(generated.status, generated.stderr).toBe(0);
  expect(await read(root, "src/routing/RegistryRoutes.tsx")).toContain("RegistryRouteView");
  expect(await read(root, "src/App.tsx")).toContain('from "./routing/RegistryRoutes.js"');
  expect(await read(root, "src/mdx-provider.tsx")).toContain('from "./routing/DocumentationLink.js"');
  expect(await read(root, "src/SearchAdapter.tsx")).toContain('from "./routing/createContentRouting.js"');
  const manifest = JSON.parse(await read(root, "package.json"));
  expect(manifest.dependencies).not.toHaveProperty("@moyarich/moyaforge");
  expect(manifest.dependencies).not.toHaveProperty("@moyarich/moyaforge-ui");
});
