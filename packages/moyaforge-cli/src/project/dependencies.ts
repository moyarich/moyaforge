import { OPTIONAL_DEPENDENCIES } from "../constants/index.js";
import type { PackageManifest } from "../types/types.js";

type Deps = Record<string, string>;

/** Add missing starter dependencies and scripts without changing consumer versions. */
export function mergeDependencies(
  manifest: PackageManifest,
  base: PackageManifest,
  template: "docs" | "hybrid" | "playground" | "existing",
  mode: "source" | "package",
  search: boolean,
  componentDependencies: string[] = [],
) {
  const existing = template === "existing";
  const prefix = existing ? "docs:" : "";
  const config = existing ? " --config moyaforge/vite.config.ts" : "";

  manifest.scripts ??= {};
  for (const action of ["dev", "build", "preview"]) {
    manifest.scripts[`${prefix}${action}`] ??= existing
      ? `vite${action === "dev" ? "" : ` ${action}`}${config}`
      : (base.scripts?.[action] ??
        `vite${action === "dev" ? "" : ` ${action}`}`);
  }
  manifest.scripts[`${prefix}typecheck`] ??= existing
    ? "tsc --noEmit -p moyaforge/tsconfig.json"
    : (base.scripts?.typecheck ?? "tsc --noEmit -p tsconfig.json");

  const runtime: Deps = {
    ...base.dependencies,
    ...((mode === "package" || template === "playground") &&
      OPTIONAL_DEPENDENCIES.package),
    ...(search && OPTIONAL_DEPENDENCIES.search),
  };
  const development: Deps = {
    ...base.devDependencies,
    ...(template === "playground"
      ? {
          shiki: "^4.5.0",
          csstype: "^3.2.3",
          "@moyarich/moyaforge-monaco": "^0.1.0",
          "@monaco-editor/react": "^4.7.0",
          "monaco-editor": "^0.58.0",
        }
      : {}),
  };
  for (const spec of componentDependencies) {
    const separator = spec.indexOf("@", 1);
    const name = separator < 0 ? spec : spec.slice(0, separator);
    if (Object.hasOwn(development, name)) continue;
    runtime[name] ??= separator < 0 ? "*" : spec.slice(separator + 1);
  }
  manifest.dependencies ??= {};
  manifest.devDependencies ??= {};

  for (const [target, required] of [
    [manifest.dependencies, runtime],
    [manifest.devDependencies, development],
  ] as const) {
    for (const [name, version] of Object.entries(required)) {
      if (manifest.dependencies[name] || manifest.devDependencies[name])
        continue;
      const counterpart =
        name === "react" ? "react-dom" : name === "react-dom" ? "react" : "";
      target[name] =
        (counterpart &&
          (manifest.dependencies[counterpart] ??
            manifest.devDependencies[counterpart])) ||
        version;
    }
  }

  const specs = (deps: Deps) =>
    Object.entries(deps).map(([name, version]) => `${name}@${version}`);
  return { manifest, dependencies: [...specs(runtime), ...specs(development)] };
}
