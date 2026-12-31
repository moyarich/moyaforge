import type { PathLike } from "node:fs";
import type {
  InstallPlan,
  PlannedFile,
  Registry,
  RegistryItem,
} from "../types/types.js";

import { readFile, writeFile, mkdir, lstat, realpath } from "node:fs/promises";
import { resolve, dirname, relative, isAbsolute, sep, parse } from "node:path";
import { spawnSync } from "node:child_process";
import type { Aliases, Registries } from "../project/component-config.js";

export const defaultRegistry =
  "https://raw.githubusercontent.com/moyarich/moyaforge/main/registry.json";
export const defaultComponentPath = "src/components/ui";
/** Read UTF-8 content, returning undefined only when the file is absent. */
export async function readOptional(path: PathLike) {
  try {
    return await readFile(path, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined;
    throw error;
  }
}
/** Resolve a path while rejecting destinations outside the project. */
export function within(root: string, path: string) {
  const destination = resolve(root, path);
  const rel = relative(resolve(root), destination);
  if (rel === ".." || rel.startsWith(`..${sep}`) || isAbsolute(rel))
    throw Error(`Path escapes project: ${path}`);
  return destination;
}
/** Check every existing ancestor, not only the destination, before writing. */
export async function safeDestination(root: string, path: string) {
  const destination = within(root, path);
  const canonicalRoot = await realpath(root);
  let current = destination;
  while (current !== resolve(root)) {
    try {
      const info = await lstat(current);
      if (info.isSymbolicLink())
        throw Error(`Refusing to write through a symlink: ${current}`);
      within(canonicalRoot, await realpath(current));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    }
    current = dirname(current);
  }
  return destination;
}
/** Validate explicitly selected documentation writes without relaxing registry target safety. */
export async function safeDocumentationDestination(
  root: string,
  docsDir: string,
  path: string,
) {
  const docsRoot = resolve(root, docsDir);
  const destination = within(docsRoot, path);
  const rel = relative(root, destination);
  if (rel !== ".." && !rel.startsWith(`..${sep}`) && !isAbsolute(rel))
    return safeDestination(root, destination);
  // External directories are explicitly opted into; validate every ancestor.
  return safeDestination(parse(destination).root, destination);
}
/** Fetch registry text with a bounded request lifetime. */
async function fetchText(url: string | URL) {
  const response = await fetch(url, { signal: AbortSignal.timeout(30000) });
  if (!response.ok)
    throw Error(`Registry request failed (${response.status}): ${url}`);
  return response.text();
}
function normalizeRegistry(value: Registry | RegistryItem): Registry {
  if ("items" in value && Array.isArray(value.items)) return value;
  if ("name" in value && Array.isArray(value.files)) return { items: [value] };
  throw Error("Invalid registry metadata");
}
/** Load local or HTTP registry metadata and its source reader. */
export async function loadRegistry(
  location = defaultRegistry,
): Promise<{ registry: Registry; read: (path: string) => Promise<string> }> {
  if (/^https?:\/\//.test(location)) {
    const url = new URL(location);
    const registry = normalizeRegistry(JSON.parse(await fetchText(url)));
    return {
      registry,
      read: async (path: string) => {
        if (
          path.startsWith("/") ||
          path.split(/[\\/]/).includes("..") ||
          /^[a-z]+:/i.test(path)
        )
          throw Error(`Invalid registry source: ${path}`);
        return fetchText(
          new URL(path.split("/").map(encodeURIComponent).join("/"), url),
        );
      },
    };
  }
  const file = resolve(
    location.endsWith(".json") ? location : `${location}/registry.json`,
  );
  const root = dirname(file);
  return {
    registry: normalizeRegistry(JSON.parse(await readFile(file, "utf8"))),
    read: async (path: string) =>
      readFile(await safeDestination(root, path), "utf8"),
  };
}
/** Resolve registry dependencies in installation order, rejecting cycles. */
export function resolveItems(
  registry: Registry,
  names: string[],
): RegistryItem[] {
  if (!Array.isArray(registry.items))
    throw Error("Registry must contain an items array");
  const items = new Map(registry.items.map((item) => [item.name, item]));
  const done = new Set<string>();
  const visiting = new Set<string>();
  const result: RegistryItem[] = [];
  function visit(name: string) {
    if (done.has(name)) return;
    if (visiting.has(name)) throw Error(`Registry dependency cycle at ${name}`);
    const item = items.get(name);
    if (!item) throw Error(`Unknown registry item: ${name}`);
    visiting.add(name);
    for (const dep of item.registryDependencies ?? []) {
      if (!dep.startsWith("moyarich/moyaforge/"))
        throw Error(`Unsupported external registry dependency: ${dep}`);
      visit(dep.slice("moyarich/moyaforge/".length).split("#")[0]);
    }
    visiting.delete(name);
    done.add(name);
    result.push(item);
  }
  names.forEach(visit);
  return result;
}
/** Plan component installation without changing the consumer project. */
export async function planComponentInstallation({
  root,
  names,
  registry,
  path = defaultComponentPath,
  aliases,
  safetyRoot = root,
  registries = {},
}: {
  root: string;
  names: string[];
  registry?: string;
  path?: string;
  aliases?: Aliases;
  registries?: Registries;
  safetyRoot?: string;
}): Promise<InstallPlan & { items: string[]; instructions: string[] }> {
  const sources = new Map<string, Awaited<ReturnType<typeof loadRegistry>>>();
  const items: Array<{
    item: RegistryItem;
    source: Awaited<ReturnType<typeof loadRegistry>>;
    name: string;
  }> = [];
  const done = new Set<string>();
  const visiting = new Set<string>();
  async function visit(reference: string, namespace = "@moyaforge") {
    const publishedPrefix = "https://moyarich.github.io/moyaforge/r/";
    if (reference.startsWith(publishedPrefix) && reference.endsWith(".json")) {
      namespace = "@moyaforge";
      reference = reference.slice(publishedPrefix.length, -5);
    }
    if (reference.startsWith("moyarich/moyaforge/")) {
      namespace = "@moyaforge";
      reference = reference.slice("moyarich/moyaforge/".length).split("#")[0]!;
    }
    if (reference.startsWith("@")) {
      const slash = reference.indexOf("/");
      if (slash < 0)
        throw Error("Expected a namespaced registry item: " + reference);
      namespace = reference.slice(0, slash);
      reference = reference.slice(slash + 1);
    }
    if (!/^[a-z0-9][a-z0-9._-]*$/i.test(reference))
      throw Error("Invalid registry item: " + reference);
    const name = namespace + "/" + reference;
    if (done.has(name)) return;
    if (visiting.has(name)) throw Error("Registry dependency cycle at " + name);
    visiting.add(name);
    const location =
      registries[namespace] ??
      (namespace === "@moyaforge" ? (registry ?? defaultRegistry) : undefined);
    if (!location) throw Error("Unknown registry: " + namespace);
    const endpoint = location.includes("{name}");
    const key = endpoint
      ? location.replaceAll("{name}", encodeURIComponent(reference))
      : location;
    let source = sources.get(key);
    if (!source) {
      source = await loadRegistry(key);
      sources.set(key, source);
    }
    const item = source.registry.items.find((item) => item.name === reference);
    if (!item) throw Error("Unknown registry item: " + name);
    for (const dependency of item.registryDependencies ?? [])
      await visit(dependency, namespace);
    visiting.delete(name);
    done.add(name);
    items.push({ item, source, name });
  }
  for (const name of names) await visit(name);
  const files = new Map<string, PlannedFile>();
  const dependencies = new Set<string>();
  for (const { item, source } of items) {
    for (const dep of item.dependencies ?? []) {
      if (
        typeof dep !== "string" ||
        !/^(?:@[a-z\d][a-z\d._-]*\/)?[a-z\d][a-z\d._-]*(?:@[^\s]+)?$/i.test(
          dep,
        ) ||
        /(?:file:|git|https?:)/i.test(dep)
      )
        throw Error(`Invalid npm registry dependency: ${dep}`);
      dependencies.add(dep);
    }
    for (const file of item.files ?? []) {
      // Component files follow the configured UI directory; sibling shared
      // utilities, hooks, styles and runners remain siblings so relative imports resolve.
      const targetPath = file.target;
      if (typeof file.path !== "string" || typeof targetPath !== "string")
        throw Error(`Unsupported registry file target: ${targetPath}`);
      const uiPrefix = `~/${defaultComponentPath}/`;
      const shared =
        /^(?:~\/src\/components\/)(utils|hooks|styles|runners)\//.exec(
          targetPath,
        );
      let destination: string;
      let suffix: string;
      if (targetPath.startsWith(uiPrefix)) {
        suffix = targetPath.slice(uiPrefix.length);
        destination = resolve(root, aliases?.ui ?? path, suffix);
      } else if (shared) {
        suffix = targetPath.slice(shared[0].length);
        destination = resolve(
          root,
          shared[1] === "runners"
            ? resolve(root, aliases?.ui ?? path, "..", "runners")
            : (aliases?.[shared[1] as "utils" | "hooks" | "styles"] ??
                resolve(root, path, "..", shared[1]!)),
          suffix,
        );
      } else if (targetPath.startsWith("~/")) {
        suffix = targetPath.slice(2);
        destination = within(root, suffix);
      } else {
        throw Error(`Unsupported registry file target: ${targetPath}`);
      }
      if (
        !suffix ||
        suffix.split(/[\\/]/).includes("..") ||
        isAbsolute(suffix) ||
        suffix.includes("\\")
      )
        throw Error(`Invalid component target: ${suffix}`);
      const target = await safeDestination(safetyRoot, destination);
      let content =
        typeof file.content === "string"
          ? file.content
          : await source.read(file.path);
      if (aliases && /\.(?:[cm]?[jt]sx?|css)$/.test(target)) {
        // Rebase relative imports from the canonical registry layout.
        const canonical = resolve(root, targetPath.slice(2));
        const remap = (specifier: string) => {
          if (!specifier.startsWith(".")) return specifier;
          const source = resolve(dirname(canonical), specifier);
          const sourceRel = relative(root, source).replaceAll("\\", "/");
          const match =
            /^src\/components\/(ui|utils|hooks|styles|runners)\/(.+)$/.exec(
              sourceRel,
            );
          if (!match) return specifier;
          const mapped = resolve(
            root,
            match[1] === "runners"
              ? resolve(root, aliases.ui, "..", "runners")
              : aliases[match[1] as keyof Aliases],
            match[2]!,
          );
          const result = relative(dirname(target), mapped).replaceAll(
            "\\",
            "/",
          );
          return result.startsWith(".") ? result : "./" + result;
        };
        content = content.replace(
          /(\b(?:from\s*|import\s*(?:\(\s*)?|@import\s+|url\(\s*))(["'])(\.[^"'\r\n]+)\2/g,
          (_match, prefix: string, quote: string, specifier: string) =>
            prefix + quote + remap(specifier) + quote,
        );
      }
      if (files.has(target) && files.get(target)!.content !== content)
        throw Error(`Conflicting registry files for ${target}`);
      files.set(target, {
        path: target,
        content,
        previous: await readOptional(target),
      });
    }
  }
  return {
    files: [...files.values()],
    dependencies: [...dependencies],
    items: items.map(({ item }) => item.name),
    instructions: items.flatMap(({ item }) =>
      typeof item.docs === "string" && item.docs.trim() ? [item.docs] : [],
    ),
  };
}
/** Describe proposed writes, preserved edits, and required dependencies. */
export function reportPlan(
  plan: InstallPlan,
  {
    root,
    diff = false,
    overwrite = false,
    log = console.log,
  }: {
    root: string;
    diff?: boolean;
    overwrite?: boolean;
    log?: (message: string) => void;
  },
) {
  for (const file of plan.files) {
    const state =
      file.previous === undefined
        ? "create"
        : file.previous === file.content
          ? "unchanged"
          : file.merge
            ? "merge"
            : overwrite && !file.documentation
              ? "replace"
              : "preserve";
    log(`${state}: ${relative(root, file.path)}`);
    if (diff && file.previous !== undefined && file.previous !== file.content) {
      log(
        `--- current/${relative(root, file.path)}\n${file.previous}\n+++ registry/${relative(root, file.path)}\n${file.content}`,
      );
    }
  }
  if (plan.dependencies.length)
    log(`npm dependencies: ${plan.dependencies.join(", ")}`);
}
/** Validate the complete plan before writing; preserve edits unless authorized. */
export async function applyPlan(
  plan: InstallPlan,
  {
    root,
    overwrite = false,
    docsDir,
  }: { root: string; overwrite?: boolean; docsDir?: string },
) {
  // Complete validation before any mutation. Existing edits are preserved unless explicitly replaced.
  for (const file of plan.files) {
    if (file.documentation && docsDir !== undefined)
      await safeDocumentationDestination(root, docsDir, file.path);
    else await safeDestination(root, file.path);
    if ((await readOptional(file.path)) !== file.previous)
      throw Error(`File changed while planning: ${file.path}`);
  }
  for (const file of plan.files) {
    if (
      file.previous !== undefined &&
      (file.documentation ||
        (!overwrite && !file.merge) ||
        file.previous === file.content)
    )
      continue;
    await mkdir(dirname(file.path), { recursive: true });
    await writeFile(file.path, file.content, {
      flag: file.previous === undefined ? "wx" : "w",
    });
  }
}
/** Install npm dependencies after planned source writes have succeeded. */
export function installDependencies(
  root: string,
  dependencies: string[],
  dev = false,
  allowEmpty = false,
) {
  if (!dependencies.length && !allowEmpty) return;
  const command = process.platform === "win32" ? "npm.cmd" : "npm";
  const result = spawnSync(
    command,
    ["install", ...(dev ? ["--save-dev"] : []), ...dependencies],
    { cwd: root, stdio: "inherit", shell: false },
  );
  if (result.error) throw result.error;
  if (result.status !== 0)
    throw Error(
      `npm install failed (${result.status}). Files are preserved; retry dependency installation.`,
    );
}
