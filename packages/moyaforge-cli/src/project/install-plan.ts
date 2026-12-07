import type { InstallPlan } from "../types/types.js";
import { resolve } from "node:path";
import { existsSync } from "node:fs";
import {
  defaultAliases,
  resolveAlias,
  resolveRegistryLocation,
  validateConfig,
  type Aliases,
  type Registries,
} from "./component-config.js";
import {
  applyPlan,
  defaultRegistry,
  defaultComponentPath,
  installDependencies,
  readOptional,
  reportPlan,
} from "../registry/registry.js";

/** Controls how CLI operations resolve, preview and modify a consumer project. */
export interface InstallOptions {
  /** Consumer project directory. Defaults to the current working directory. */
  cwd?: string;
  /** Registry URL or local registry path; overrides the consumer configuration. */
  registry?: string;
  /** Component destination directory; overrides the consumer configuration. */
  path?: string;
  /** Documentation destination, relative to the project or absolute. Defaults to docs. */
  docsDir?: string;
  /** Starter template used when creating a project. */
  template?: "playground";
  /** Application destination relative to cwd. */
  appDir?: string;
  /** Set false to skip sample documentation. */
  starterDocs?: boolean;
  /** Use SQLite full-text search (enabled by default); false uses page-title search. */
  search?: boolean;
  /** Report planned changes without writing files or installing dependencies. */
  dryRun?: boolean;
  /** Include file diffs in the plan report. */
  diff?: boolean;
  /** Permit replacing existing files. */
  overwrite?: boolean;
  /** Set to false to skip npm dependency installation. */
  install?: boolean;
}

export async function resolveConsumer(
  options: InstallOptions,
  allowMissing = false,
) {
  const root = resolve(options.cwd ?? ".");
  if (!allowMissing && !existsSync(root))
    throw Error(`Project directory does not exist: ${root}`);
  const config = validateConfig(
    JSON.parse(
      (await readOptional(resolve(root, "moyaforge.components.json"))) ?? "{}",
    ),
  );
  const registries: Registries = Object.fromEntries(
    Object.entries({ "@moyaforge": defaultRegistry, ...config.registries }).map(
      ([name, source]) => [name, resolveRegistryLocation(root, source)],
    ),
  );
  if (options.registry)
    registries["@moyaforge"] = resolveRegistryLocation(
      process.cwd(),
      options.registry,
    );
  const aliases = defaultAliases(
    root,
    options.path ??
      config.aliases?.ui ??
      (config.aliases?.components
        ? resolveAlias(root, config.aliases.components) + "/ui"
        : defaultComponentPath),
  );
  if (!options.path) {
    if (config.aliases?.components) {
      const components = resolveAlias(root, config.aliases.components);
      Object.assign(aliases, {
        components,
        utils: components + "/utils",
        hooks: components + "/hooks",
        styles: components + "/styles",
      });
    }
    for (const [key, value] of Object.entries(config.aliases ?? {}))
      aliases[key as keyof Aliases] = resolveAlias(root, value);
  }
  return {
    root,
    registry: registries["@moyaforge"]!,
    path: aliases.ui,
    aliases,
    registries,
  };
}

/** Apply a command-created plan, with safety and npm installation handled centrally. */
export async function executePlan(
  plan: InstallPlan,
  options: InstallOptions,
  root: string,
  kind: "configuration" | "project" | "components",
  installRoot = root,
): Promise<void> {
  reportPlan(plan, { root, diff: options.diff, overwrite: options.overwrite });
  const notes = () => {
    if (plan.instructions?.length)
      console.log(`\nSetup notes:\n\n${plan.instructions.join("\n\n")}`);
  };
  if (options.dryRun) {
    notes();
    console.log("Dry run: no files or dependencies changed.");
    return;
  }
  if (
    kind === "components" &&
    !existsSync(resolve(root, "package.json")) &&
    options.install !== false
  )
    throw Error(
      "No package.json found. Run init first, or use --no-install to copy source only.",
    );

  await applyPlan(plan, {
    root,
    overwrite: options.overwrite,
    docsDir: kind === "project" ? options.docsDir : undefined,
  });
  if (options.install !== false) {
    if (kind === "project") installDependencies(installRoot, [], false, true);
    else if (kind === "components") {
      const manifest = JSON.parse(
        (await readOptional(resolve(root, "package.json"))) ?? "{}",
      );
      const declared = {
        ...manifest.dependencies,
        ...manifest.devDependencies,
        ...manifest.peerDependencies,
      };
      installDependencies(
        root,
        plan.dependencies.filter(
          (spec) => !declared[spec.replace(/@[^@/]+$/, "")],
        ),
      );
    }
  }
  console.log(
    kind === "project"
      ? "MoyaForge app created. Run npm install if skipped, then npm run dev from the application directory."
      : kind === "configuration"
        ? "MoyaForge configured. Use moyaforge add to install components."
        : "Components installed. Import the component source; styles are loaded automatically.",
  );
  notes();
}
