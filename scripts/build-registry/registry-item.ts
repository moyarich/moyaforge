import { readFile } from "node:fs/promises";
import { basename, dirname, relative, resolve } from "node:path";
import type {
  BuildContext,
  RegistryFile,
  RegistryItem,
  RegistrySpec,
} from "./registry-types.ts";
import { collectGraph } from "./registry-graph.ts";
import { byCodeUnit, byName, isFile, titleCase } from "./registry-utils.ts";

/**
 * Install public components directly under ui/, not ui/components/.
 * Files outside src/components must retain their relative import positions.
 */
function installTarget(ctx: BuildContext, spec: RegistrySpec, file: string) {
  if (file === spec.entry && spec.template)
    return `${spec.source.target}/${basename(file)}`;
  if (file.startsWith(spec.source.componentRoot + "/"))
    return `${spec.source.target}/${relative(spec.source.componentRoot, file)}`;
  return `${dirname(spec.source.target)}/${relative(spec.source.sourceRoot, file)}`;
}

function classifyFile(file: string, spec: RegistrySpec): RegistryFile["type"] {
  const name = basename(file);
  if (/^use[A-Z].*\.tsx?$/.test(name)) return "registry:hook";
  if (file.endsWith(".tsx")) return spec.type === "registry:ui" ? "registry:ui" : "registry:component";
  if (file.endsWith(".ts") && !/^index\.|\.types\.ts$/.test(name)) return "registry:lib";
  return "registry:file";
}

export async function buildItem(
  ctx: BuildContext,
  name: string,
  spec: RegistrySpec,
): Promise<RegistryItem> {
  const { files, dependencies } = await collectGraph(ctx, spec);

  const installed = [...files]
    .map((file): RegistryFile => ({
      path: relative(ctx.root, file),
      type: classifyFile(file, spec),
      target: installTarget(ctx, spec, file),
    }))
    .sort((a, b) => byCodeUnit(a.path, b.path));

  // Documentation belongs to the registry, never to component source folders.
  const guidePath = ctx.docsRoot && resolve(ctx.docsRoot, `${name}.md`);
  const docs =
    guidePath && (await isFile(guidePath))
      ? await readFile(guidePath, "utf8")
      : undefined;

  return {
    name,
    type: spec.type ?? (spec.template
      ? "registry:block"
      : spec.utility
        ? "registry:lib"
        : spec.source.type),
    title: titleCase(name),
    description: `Editable MoyaForge ${name} source. Components import their own CSS.`,
    ...(docs ? { docs } : {}),
    dependencies: [...dependencies]
      .sort(([a], [b]) => byName(a, b))
      .map(([pkg, version]) => `${pkg}@${version}`),
    files: installed,
  };
}
