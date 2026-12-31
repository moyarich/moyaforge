import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve, relative, isAbsolute } from "node:path";

const root = resolve(import.meta.dirname, "../..");
const output = resolve(root, "apps/playground/dist/r");
const base = "https://moyarich.github.io/moyaforge/r/";
const registry = JSON.parse(await readFile(resolve(root, "registry.json"), "utf8"));
const names = new Set<string>(registry.items.map((item: { name: string }) => item.name));
await mkdir(output, { recursive: true });
for (const item of registry.items) {
  if (!/^[a-z0-9][a-z0-9._-]*$/.test(item.name))
    throw Error("Invalid registry name: " + item.name);
  const registryDependencies = (item.registryDependencies ?? []).map((dep: string) => {
    const name = dep.replace(/^@moyaforge\//, "").replace(/^moyarich\/moyaforge\//, "").split("#")[0]!;
    return names.has(name) ? base + name + ".json" : dep;
  });
  const files = await Promise.all((item.files ?? []).map(async (file: { path: string; content?: string }) => {
    const source = resolve(root, file.path);
    const rel = relative(root, source);
    if (rel.startsWith("..") || isAbsolute(rel)) throw Error("Invalid registry source: " + file.path);
    return { ...file, content: file.content ?? await readFile(source, "utf8") };
  }));
  await writeFile(resolve(output, item.name + ".json"), JSON.stringify({
    $schema: "https://ui.shadcn.com/schema/registry-item.json",
    ...item, registryDependencies, files,
  }, null, 2) + "\n");
}
await writeFile(resolve(output, "registry.json"), JSON.stringify(registry, null, 2) + "\n");
