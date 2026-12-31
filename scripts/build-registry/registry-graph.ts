import { readFile, realpath } from "node:fs/promises";
import { basename, dirname, relative, resolve } from "node:path";
import { imports } from "./imports.ts";
import type { BuildContext, RegistrySpec } from "./registry-types.ts";
import { isFile, packageName } from "./registry-utils.ts";

async function resolveImport(
  ctx: BuildContext,
  base: string,
  specifier: string,
) {
  const path = resolve(dirname(base), specifier.replace(/[?#].*$/, ""));
  for (const candidate of [
    path,
    path.replace(/\.js$/, ".ts"),
    path.replace(/\.js$/, ".tsx"),
    `${path}.ts`,
    `${path}.tsx`,
    resolve(path, "index.ts"),
    resolve(path, "index.tsx"),
  ])
    if (await isFile(candidate)) return candidate;
  throw Error(
    `Unresolved registry import '${specifier}' in ${relative(ctx.root, base)}`,
  );
}

/** Walks the import graph from a spec's entry, collecting files and npm deps. */
export async function collectGraph(ctx: BuildContext, spec: RegistrySpec) {
  const files = new Set<string>();
  const dependencies = new Map<string, string>();

  async function visit(file: string, template = false) {
    const canonical = await realpath(file);
    if (!template && !canonical.startsWith(spec.source.sourceRoot + "/"))
      throw Error(`Registry file outside configured component source: ${file}`);
    if (files.has(file)) return;
    files.add(file);

    const text = await readFile(file, "utf8");
    for (const specifier of imports(text, file)) {
      if (specifier.startsWith(".")) {
        // Templates retain their installed location alongside the copied source tree.
        const base = template
          ? resolve(spec.source.componentRoot, basename(file))
          : file;
        await visit(await resolveImport(ctx, base, specifier));
      } else {
        // Vite virtual modules are provided by the configured consumer plugin.
        if (specifier.startsWith("virtual:")) continue;
        const pkg = packageName(specifier);
        if (!spec.source.declared[pkg])
          throw Error(
            `Undeclared registry dependency '${pkg}' imported by ${relative(ctx.root, file)}`,
          );
        dependencies.set(pkg, spec.source.declared[pkg]);
        // Installed TypeScript source also needs any declared companion types.
        const types = `@types/${pkg.replace(/^@/, "").replace("/", "__")}`;
        if (spec.source.declared[types])
          dependencies.set(types, spec.source.declared[types]);
      }
    }
  }

  await visit(spec.entry, spec.template);
  return { files, dependencies };
}
