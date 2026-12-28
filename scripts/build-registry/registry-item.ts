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
    return `${ctx.targetDir}/${basename(file)}`;
  if (file.startsWith(spec.source.componentRoot + "/"))
    return `${ctx.targetDir}/${relative(spec.source.componentRoot, file)}`;
  return `${dirname(ctx.targetDir)}/${relative(spec.source.sourceRoot, file)}`;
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
      type: "registry:file",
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
    type: spec.template
      ? "registry:block"
      : spec.utility
        ? "registry:lib"
        : "registry:component",
    title: titleCase(name),
    description: `Editable MoyaForge ${name} source. Components import their own CSS.`,
    ...(docs ? { docs } : {}),
    dependencies: [...dependencies]
      .sort(([a], [b]) => byName(a, b))
      .map(([pkg, version]) => `${pkg}@${version}`),
    files: installed,
  };
}
