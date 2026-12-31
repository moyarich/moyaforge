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

  // Include CLI-installable hooks and routing, maintained outside the component scanner.
  const extraFile = resolve(context.root, "registry/routing.json");
  let supplemental: RegistryItem[] = [];
  try {
    const parsed: unknown = JSON.parse(await readFile(extraFile, "utf8"));
    if (
      !parsed ||
      typeof parsed !== "object" ||
      !("items" in parsed) ||
      !Array.isArray(parsed.items)
    )
      throw Error("Invalid routing registry manifest");
    supplemental = parsed.items as RegistryItem[];
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
  for (const item of supplemental) {
    if (!item.name || items.some((existing) => existing.name === item.name))
      throw Error(`Duplicate or invalid registry item: ${item.name}`);
    if (!item.files?.length)
      throw Error(`Registry item has no files: ${item.name}`);
    for (const file of item.files) {
      const sourcePrefix = "packages/moyaforge-ui/src/routing/";
      const targetPrefix = "~/src/routing/";
      const sourceName = file.path.slice(sourcePrefix.length);
      const targetName = file.target.slice(targetPrefix.length);
      if (
        !file.path.startsWith(sourcePrefix) ||
        !file.target.startsWith(targetPrefix) ||
        sourceName !== targetName ||
        !/^[A-Za-z][A-Za-z0-9._-]+$/.test(sourceName) ||
        (!sourceName.endsWith(".ts") && !sourceName.endsWith(".tsx"))
      )
        throw Error(`Invalid routing source or target: ${item.name}`);
      await readFile(resolve(context.root, file.path), "utf8");
    }
    items.push(item);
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
