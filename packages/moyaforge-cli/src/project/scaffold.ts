import type {
  InstallPlan,
  PlannedFile,
  PackageManifest,
} from "../types/types.js";
import { readdir, readFile, lstat } from "node:fs/promises";
import { resolve, relative, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  defaultComponentPath,
  defaultRegistry,
  readOptional,
  safeDestination,
  safeDocumentationDestination,
} from "../registry/registry.js";
import {
  createComponentConfig,
  defaultAliases,
  type Aliases,
  type Registries,
} from "./component-config.js";
import { mergeDependencies } from "./dependencies.js";

export interface ScaffoldOptions {
  root: string;
  template?: "playground";
  hostRoot?: string;
  starterDocs?: boolean;
  search?: boolean;
  path?: string;
  /** Documentation destination relative to root, or an absolute path. */
  docsDir?: string;
  registry?: string;
  aliases?: Aliases;
  registries?: Registries;
  componentDependencies?: string[];
}

const templates = fileURLToPath(new URL("../../templates/", import.meta.url));
const json = (value: unknown) => JSON.stringify(value, null, 2) + "\n";

async function* filesIn(directory: string): AsyncGenerator<string> {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) yield* filesIn(path);
    else if (entry.isFile()) yield path;
  }
}

async function hasDocumentation(directory: string): Promise<boolean> {
  try {
    const info = await lstat(directory);
    if (info.isSymbolicLink() || !info.isDirectory())
      throw Error("Invalid documentation directory: " + directory);
    for await (const file of filesIn(directory)) {
      if (/\.mdx?$/i.test(file)) return true;
    }
    return false;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return false;
    throw error;
  }
}

/** Plan changes without writing; existing consumer files are kept unless merged. */
export async function planProject({
  root,
  template = "playground",
  search = true,
  hostRoot = root,
  starterDocs = true,
  path = defaultComponentPath,
  docsDir = "docs",
  registry = defaultRegistry,
  aliases,
  registries,
  componentDependencies = [],
}: ScaffoldOptions): Promise<InstallPlan & { manifestPath: string }> {
  if (template !== "playground") throw Error("--template must be playground");

  const appRoot = root;
  const docsRoot = resolve(root, docsDir);
  const docsBase = relative(appRoot, docsRoot).replaceAll("\\", "/") || ".";
  // Use one mapping for Vite and TypeScript, relative to the generated app.
  const destinations = aliases ?? defaultAliases(root, path);
  const appRelative = (destination: string) => {
    const value =
      relative(appRoot, resolve(root, destination)).replaceAll("\\", "/") ||
      ".";
    return value.startsWith(".") ? value : "./" + value;
  };
  const importAliases = Object.fromEntries([
    ["@", appRelative("src")],
    ...Object.entries(destinations).map(([key, value]) => [
      "@/" + key,
      appRelative(value),
    ]),
  ]);
  const tsPaths = Object.fromEntries(
    Object.entries(importAliases).map(([key, value]) => [
      key + "/*",
      [value + "/*"],
    ]),
  );
  const tsIncludes = [
    ...new Set([
      "src",
      "*.ts",
      ...Object.values(destinations).map(appRelative),
    ]),
  ];
  const tokens: Record<string, string> = {
    __IMPORT_ALIASES__: JSON.stringify(importAliases, null, 2),
    __TS_PATHS__: JSON.stringify(tsPaths, null, 2),
    __TS_INCLUDES__: JSON.stringify(tsIncludes),
    __PROJECT_ROOT__: ".",
    __DOCS_BASE__: JSON.stringify(docsBase),
    __MONACO_TYPES__: ', "@moyarich/moyaforge-monaco/vite/react-types"',
    __SEARCH_PLUGIN_IMPORT__: search
      ? 'import { sqliteSearchPlugin } from "@moyarich/moyaforge-search-sqlite/vite";\nimport { createSearchProvider } from "./search-provider.js";'
      : "",
    __SEARCH_PLUGIN__: search
      ? "sqliteSearchPlugin(createSearchProvider(registry, contentRoot, discovery)),"
      : "",
  };

  const files: PlannedFile[] = [];
  const add = async (
    path: string,
    content: string,
    merge = false,
    documentation = false,
  ) => {
    const destination = documentation
      ? await safeDocumentationDestination(
          hostRoot,
          resolve(root, docsDir),
          path,
        )
      : await safeDestination(hostRoot, path);
    files.push({
      path: destination,
      content,
      merge,
      ...(documentation ? { documentation: true } : {}),
      previous: await readOptional(destination),
    });
  };

  // Optional template directories overlay files at the same relative path.
  const selected = new Map<string, string>();
  for (const layer of [
    "base",
    "playground",
    ...(search ? ["playground/search"] : []),
  ]) {
    const folder = join(templates, layer);
    for await (const file of filesIn(folder)) {
      const name = relative(folder, file).replace(/\.template$/, "");
      if (
        name !== "package.json" &&
        !(layer === "playground" && name.startsWith("search/"))
      )
        selected.set(name, await readFile(file, "utf8"));
    }
  }
  for (const [name, source] of selected) {
    let content = source;
    for (const [token, value] of Object.entries(tokens))
      content = content.replaceAll(token, () => value);
    await add(resolve(appRoot, name), content);
  }

  await safeDocumentationDestination(hostRoot, docsRoot, docsRoot);
  if (starterDocs && !(await hasDocumentation(docsRoot))) {
    const docsFolder = join(templates, "docs");
    const codePreviewExample = await readFile(
      join(templates, "playground-preview-code.mdx"),
      "utf8",
    );
    for await (const file of filesIn(docsFolder)) {
      const content = await readFile(file, "utf8");
      await add(
        resolve(docsRoot, relative(docsFolder, file)),
        content.replace(
          "__CODE_PREVIEW_EXAMPLE__",
          codePreviewExample ? codePreviewExample + "\n" : "",
        ),
        false,
        true,
      );
    }

    await add(
      resolve(docsRoot, "20-components/Greeting.tsx"),
      await readFile(join(templates, "playground-greeting.tsx"), "utf8"),
      false,
      true,
    );
  }

  const manifestPath = resolve(root, "package.json");
  const base: PackageManifest = JSON.parse(
    await readFile(join(templates, "base/package.json"), "utf8"),
  );
  const previous = await readOptional(manifestPath);
  const manifest: PackageManifest = previous
    ? JSON.parse(previous)
    : structuredClone(base);
  const merged = mergeDependencies(
    manifest,
    base,
    search,
    componentDependencies,
  );
  await add(manifestPath, json(merged.manifest), true);
  await add(
    resolve(root, "moyaforge.components.json"),
    json(createComponentConfig(root, path, registry, aliases, registries)),
  );

  return { files, dependencies: merged.dependencies, manifestPath };
}

/** Initialize registry settings only, without creating a documentation site. */
export async function planConfiguration({
  root,
  registry = defaultRegistry,
  aliases,
  registries,
  path = defaultComponentPath,
}: Pick<
  ScaffoldOptions,
  "root" | "registry" | "path" | "aliases" | "registries"
>): Promise<InstallPlan> {
  const configPath = await safeDestination(
    root,
    resolve(root, "moyaforge.components.json"),
  );
  return {
    files: [
      {
        path: configPath,
        content: json(
          createComponentConfig(root, path, registry, aliases, registries),
        ),
        previous: await readOptional(configPath),
      },
    ],
    dependencies: [],
  };
}
