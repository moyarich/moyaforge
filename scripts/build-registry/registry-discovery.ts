import { readdir } from "node:fs/promises";
import { basename, extname, resolve } from "node:path";
import type {
  BuildContext,
  RegistrySpec,
  SourceContext,
} from "./registry-types.ts";
import { isFile, kebab, pathExists } from "./registry-utils.ts";

export async function discoverSpecs(ctx: BuildContext) {
  const specs = new Map<string, RegistrySpec>();

  function add(name: string, spec: RegistrySpec) {
    const existing = specs.get(name);
    if (existing)
      throw Error(
        `Duplicate registry name '${name}': ${existing.entry} and ${spec.entry}`,
      );
    specs.set(name, spec);
  }

  async function discoverComponents(folder: string, source: SourceContext) {
    const entries = (await readdir(folder, { withFileTypes: true })).sort(
      (a, b) => a.name.localeCompare(b.name, "en"),
    );
    if (folder !== source.componentRoot) {
      const entry = entries.find(
        (item) => item.isFile() && /^index\.(ts|tsx)$/.test(item.name),
      );
      if (entry) {
        const folderName = basename(folder);
        add(source.nameOverrides[folderName] ?? kebab(folderName), {
          entry: resolve(folder, entry.name),
          source,
          type: source.types[folderName] ?? source.type,
        });
      }
    }
    for (const entry of entries)
      if (entry.isDirectory())
        await discoverComponents(resolve(folder, entry.name), source);
  }

  for (const source of ctx.sources) {
    if (await pathExists(source.componentRoot)) {
      if (source.discovery === "files") {
        for (const file of await readdir(source.componentRoot, { withFileTypes: true })) {
          if (!file.isFile() || !/\.tsx?$/.test(file.name) || file.name.endsWith(".d.ts")) continue;
          const stem = basename(file.name, extname(file.name));
          add(source.nameOverrides[stem] ?? kebab(stem), {
            entry: resolve(source.componentRoot, file.name),
            source,
            type: source.types[stem] ?? (/^use[A-Z]/.test(stem) ? "registry:hook" : file.name.endsWith(".tsx") ? source.type : "registry:lib"),
          });
        }
      } else await discoverComponents(source.componentRoot, source);
    }
    if (source.runnersRoot && (await pathExists(source.runnersRoot))) {
      for (const dir of await readdir(source.runnersRoot, {
        withFileTypes: true,
      })) {
        if (!dir.isDirectory()) continue;
        const entry = resolve(source.runnersRoot, dir.name, "index.ts");
        if (await isFile(entry))
          add("runner-" + kebab(dir.name), { entry, source, utility: true });
      }
    }
  }

  if (ctx.templateRoot && (await pathExists(ctx.templateRoot)))
    for (const entry of (await readdir(ctx.templateRoot)).sort())
      if (/\.(tsx|ts)$/.test(entry))
        add(kebab(basename(entry, extname(entry))), {
          entry: resolve(ctx.templateRoot, entry),
          source: ctx.sources[0],
          template: true,
        });

  return specs;
}
