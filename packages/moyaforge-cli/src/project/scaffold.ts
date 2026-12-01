import type {
  InstallPlan,
  PlannedFile,
  PackageManifest,
} from "../types/types.js";
import { readdir, readFile } from "node:fs/promises";
import { resolve, relative, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  defaultDirectory,
  defaultRegistry,
  readOptional,
  safeDestination,
  safeDocumentationDestination,
  within,
} from "../registry/registry.js";
import { mergeDependencies } from "./dependencies.js";

export interface ScaffoldOptions {
  root: string;
  mode?: "source" | "package";
  template?: "docs" | "hybrid" | "playground" | "existing";
  search?: boolean;
  directory?: string;
  /** Documentation destination relative to root, or an absolute path. */
  docsDir?: string;
  registry?: string;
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

/** Plan changes without writing; existing consumer files are kept unless merged. */
export async function planProject({
  root,
  mode = "source",
  template = "docs",
  search = false,
  directory = defaultDirectory,
  docsDir = "docs",
  registry = defaultRegistry,
  componentDependencies = [],
}: ScaffoldOptions): Promise<InstallPlan & { manifestPath: string }> {
  if (mode !== "source" && mode !== "package")
    throw Error("--mode must be source or package");
  if (
    template !== "docs" &&
    template !== "hybrid" &&
    template !== "playground" &&
    template !== "existing"
  )
    throw Error("--template must be docs, hybrid, playground or existing");

  const appRoot = within(root, template === "existing" ? "moyaforge" : ".");
  const docsRoot = resolve(root, docsDir);
  const docsBase = relative(appRoot, docsRoot).replaceAll("\\\\", "/") || ".";
  const uiPath = relative(
    resolve(appRoot, "src"),
    within(root, directory),
  ).replaceAll("\\", "/");
  const tokens: Record<string, string> = {
    __UI__: uiPath.startsWith(".") ? uiPath : `./${uiPath}`,
    __SOURCE_ALIAS__: template === "existing" ? "../src" : "./src",
    __DOCS_BASE__: JSON.stringify(docsBase),
    __MONACO_TYPES__:
      template === "playground"
        ? ', "@moyarich/moyaforge-monaco/vite/react-types"'
        : "",
    __PLAYGROUND_ENABLED__: String(
      template === "hybrid" || template === "playground",
    ),
    __SEARCH_PLUGIN_IMPORT__: search
      ? 'import { sqliteSearchPlugin } from "@moyarich/moyaforge-search-sqlite/vite";'
      : "",
    __SEARCH_PLUGIN__: search
      ? template === "playground"
        ? "sqliteSearchPlugin({ discovery, registry, root: contentRoot }),"
        : "sqliteSearchPlugin({ registry, root: import.meta.dirname }),"
      : "",
  };

  const files: PlannedFile[] = [];
  const add = async (path: string, content: string, merge = false, documentation = false) => {
    const destination = documentation
      ? await safeDocumentationDestination(root, docsDir, path)
      : await safeDestination(root, path);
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
    ...(mode === "package" ? ["package"] : []),
    ...(search ? ["search"] : []),
    ...(template === "playground"
      ? ["playground", ...(search ? ["playground/search"] : [])]
      : []),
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
      content = content.replaceAll(token, value);
    await add(resolve(appRoot, name), content);
  }

  const docsFolder = join(templates, "docs");
  const codePreviewExample = template === "playground"
    ? await readFile(join(templates, "playground-preview-code.mdx"), "utf8")
    : "";
  for await (const file of filesIn(docsFolder)) {
    const content = await readFile(file, "utf8");
    await add(
      resolve(docsRoot, relative(docsFolder, file)),
      content.replace("__CODE_PREVIEW_EXAMPLE__", codePreviewExample ? codePreviewExample + "\n" : ""),
      false,
      true,
    );
  }

  if (template === "playground") {
    await add(
      resolve(docsRoot, "components/Greeting.tsx"),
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
    : template === "existing"
      ? {
          name: base.name,
          version: base.version,
          private: base.private,
          type: base.type,
        }
      : structuredClone(base);
  const merged = mergeDependencies(
    manifest,
    base,
    template,
    mode,
    search,
    componentDependencies,
  );
  await add(manifestPath, json(merged.manifest), true);
  await add(
    resolve(root, "moyaforge.components.json"),
    json({ registry, directory }),
  );

  return { files, dependencies: merged.dependencies, manifestPath };
}

/** Initialize registry settings only, without creating a documentation site. */
export async function planConfiguration({
  root,
  registry = defaultRegistry,
  directory = defaultDirectory,
}: Pick<
  ScaffoldOptions,
  "root" | "registry" | "directory"
>): Promise<InstallPlan> {
  const path = await safeDestination(
    root,
    resolve(root, "moyaforge.components.json"),
  );
  return {
    files: [
      {
        path,
        content: json({ registry, directory }),
        previous: await readOptional(path),
      },
    ],
    dependencies: [],
  };
}
