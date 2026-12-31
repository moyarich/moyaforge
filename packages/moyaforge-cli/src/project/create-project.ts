import { resolve } from "node:path";
import { existsSync } from "node:fs";
import {
  planComponentInstallation,
  safeDestination,
} from "../registry/registry.js";
import { planProject } from "./scaffold.js";
import {
  executePlan,
  resolveConsumer,
  type InstallOptions,
} from "./install-plan.js";

/**
 * Scaffold a documentation project with the components required by its template.
 * Combines configuration, starter files and component dependencies into one plan.
 * @param options - Template, project location, search and installation controls.
 * @returns A promise that resolves after the plan is reported or applied.
 * @example await createProject({ template: "playground", dryRun: true });
 */
export async function createProject(options: InstallOptions): Promise<void> {
  const search = options.search ?? true;
  const host = resolve(options.cwd ?? ".");
  if (!existsSync(host))
    throw Error(`Project directory does not exist: ${host}`);
  const app = await safeDestination(host, options.appDir ?? "moyaforge");
  const docsDir = resolve(host, options.docsDir ?? "docs");
  if (docsDir === app)
    throw Error("Application and documentation directories must be distinct");
  const { root, registry, path, aliases, registries } = await resolveConsumer(
    { ...options, cwd: app },
    true,
  );
  const components = await planComponentInstallation({
    root,
    safetyRoot: host,
    registry,
    path,
    aliases,
    registries,
    names: [
      "registry-routes",
      ...(search ? ["create-content-routing"] : []),
      "documentation-site",
      "sidebar",
      "doc-outline",
      "custom-block",
      "card",
      "code-block",
      "code-group",
      "preview-code",
      "preview-code-editor",
      "mermaid-diagram",
      ...(search ? ["search"] : []),
    ],
  });
  const project = await planProject({
    root,
    registry,
    path,
    aliases,
    registries,
    template: options.template,
    search,
    docsDir,
    starterDocs: options.starterDocs,
    hostRoot: host,
    componentDependencies: components.dependencies,
  });
  await executePlan(
    {
      files: [...components.files, ...project.files],
      dependencies: project.dependencies,
      instructions: components.instructions,
    },
    { ...options, docsDir },
    host,
    "project",
    root,
  );
}
