import {
  resolveConsumer,
  type InstallOptions,
} from "../project/install-plan.js";
import { loadRegistry } from "./registry.js";

export async function listComponents(options: InstallOptions): Promise<void> {
  const { registries } = await resolveConsumer(options);
  for (const [namespace, location] of Object.entries(registries)) {
    if (location.includes("{name}")) {
      console.log(
        namespace + ": item endpoint (install using " + namespace + "/<name>)",
      );
      continue;
    }
    const { registry: source } = await loadRegistry(location);
    for (const item of source.items)
      console.log(
        `${namespace}/${item.name}: ${item.description ?? item.title ?? ""}`,
      );
  }
}
