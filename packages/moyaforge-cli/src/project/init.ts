import type { InstallOptions } from "./install-plan.js";
import { createProject } from "./create-project.js";

/** Initialize a self-contained documentation application. */
export async function initializeProject(
  options: InstallOptions,
): Promise<void> {
  await createProject(options);
}
