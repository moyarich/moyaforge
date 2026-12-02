import { planConfiguration } from "./scaffold.js";
import {
  executePlan,
  resolveConsumer,
  type InstallOptions,
} from "./install-plan.js";
import { createProject } from "./create-project.js";

/**
 * Initialize component registry configuration in an existing project.
 * Supplying a template, documentation directory or an explicit search setting delegates to project scaffolding.
 * @param options - Consumer project and installation controls.
 * @returns A promise that resolves when initialization completes.
 * @example await initializeProject({ cwd: ".", dryRun: true });
 */
export async function initializeProject(
  options: InstallOptions,
): Promise<void> {
  if (
    options.template !== undefined ||
    options.docsDir !== undefined ||
    options.search !== undefined
  ) {
    await createProject(options);
    return;
  }
  const { root, registry, path, aliases, registries } = await resolveConsumer(options);
  await executePlan(
    await planConfiguration({ root, registry, path, aliases, registries }),
    options,
    root,
    "configuration",
  );
}
