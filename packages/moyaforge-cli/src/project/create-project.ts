import { planComponentInstallation } from "../registry/registry.js";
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
  const search = options.search ?? (options.template !== "existing");
  const { root, registry, path, aliases, registries } = await resolveConsumer(options);
  const components = await planComponentInstallation({
    root,
    registry,
    path,
    aliases,
    registries,
    names: [
      "documentation-site",
      "sidebar-v1",
      "doc-outline",
      "custom-block",
      "card",
      "code-block",
      "code-group",
      "preview-code",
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
    docsDir: options.docsDir,
    componentDependencies: components.dependencies,
  });
  await executePlan(
    {
      files: [...components.files, ...project.files],
      dependencies: project.dependencies,
      instructions: components.instructions,
    },
    options,
    root,
    "project",
  );
}
