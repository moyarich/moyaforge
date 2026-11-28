import { resolve } from "node:path";
import { checkContentLinks, formatLinkIssues } from "./check-links.js";

/** Load the default registry configuration through a temporary Vite SSR server, closing the server even if loading fails. */
export async function loadRegistryConfig(root: string, configPath: string) {
  const { createServer } = await import("vite");
  const server = await createServer({
    root,
    configFile: false,
    appType: "custom",
    server: { middlewareMode: true },
  });

  try {
    const mod = await server.ssrLoadModule(resolve(root, configPath));
    return mod.default;
  } finally {
    await server.close();
  }
}

/** Validate configured documentation links, print diagnostics, and set the process exit code when invalid links are found. */
export async function checkRegistryLinks(root: string, configPath: string) {
  const registry = await loadRegistryConfig(root, configPath);

  const issues = await checkContentLinks(registry, root);

  if (issues.length) {
    console.error(formatLinkIssues(issues));
    console.error(`Found ${issues.length} invalid internal content link(s).`);
    process.exitCode = 1;
  } else {
    console.log("All registered internal documentation links are valid.");
  }
}
