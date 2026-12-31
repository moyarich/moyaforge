import { format } from "prettier";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import {
  buildItem,
  createContext,
  discoverSpecs,
  type RegistryItem,
  type RegistryComponentSource,
} from "./registry-source.ts";
import { updateRegistryOutput } from "./output.ts";

/** Paths are relative to the workspace root supplied by the caller. */
export interface BuildRegistryOptions {
  /** Additional registry manifests, relative to the workspace root. */
  manifests?: readonly string[];
  name?: string;
  homepage?: string;
  check?: boolean;
  packages?: readonly RegistryComponentSource[];
  dependencyManifests?: readonly string[];
  templatesDir?: string | false;
  docsDir?: string | false;
  outputFile?: string;
  targetDir?: string;
  legacyStylesDir?: string | false;
}

export async function buildRegistry(
  root: string,
  {
    name = "registry",
    homepage,
    check = false,
    outputFile = "registry.json",
    legacyStylesDir = false,
    manifests = [],
    ...sources
  }: BuildRegistryOptions = {},
) {
  const context = await createContext(root, sources);
  const specs = await discoverSpecs(context);
  const items: RegistryItem[] = [];
  for (const [name, spec] of [...specs].sort(([a], [b]) =>
    a.localeCompare(b, "en"),
  )) {
    items.push(await buildItem(context, name, spec));
  }

  // Explicit registry items can supplement discovery without source-specific rules.
  for (const manifest of manifests) {
    const parsed = JSON.parse(await readFile(resolve(context.root, manifest), "utf8"));
    if (!Array.isArray(parsed.items)) throw Error("Invalid registry manifest: " + manifest);
    for (const item of parsed.items as RegistryItem[]) {
      if (!item.name || items.some((existing) => existing.name === item.name))
        throw Error("Duplicate or invalid registry item: " + item.name);
      if (!item.files?.length) throw Error("Registry item has no files: " + item.name);
      for (const file of item.files) {
        if (file.path.startsWith("/") || file.path.includes("\\") || file.path.split("/").includes("..") ||
            !file.target.startsWith("~/") || file.target.split("/").includes(".."))
          throw Error("Invalid registry source or target: " + file.path);
        await readFile(resolve(context.root, file.path), "utf8");
      }
      items.push(item);
    }
  }
  items.sort((a, b) => a.name.localeCompare(b, "en"));

  const registry = {
    $schema: "https://ui.shadcn.com/schema/registry.json",
    name,
    ...(homepage ? { homepage } : {}),
    items,
  };
  const output = await format(JSON.stringify(registry, null, 2), {
    parser: "json",
  });
  await updateRegistryOutput(context.root, output, check, {
    outputFile,
    legacyStylesDir,
  });
  return registry;
}
