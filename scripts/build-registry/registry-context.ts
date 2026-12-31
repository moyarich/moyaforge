import { realpath } from "node:fs/promises";
import { relative, resolve } from "node:path";
import type { BuildRegistryOptions } from "./build-registry.ts";
import type { BuildContext, RegistryManifest } from "./registry-types.ts";
import { isFile, readJson } from "./registry-utils.ts";

export async function createContext(
  rawRoot: string,
  {
    // Keep the original default for existing programmatic callers. The CLI
    // always supplies the complete list from registry.config.ts.
    packages = [{ packagePath: "packages/moyaforge-ui" }],
    dependencyManifests = [],
    templatesDir = "registry/templates",
    docsDir = "registry/docs",
    targetDir = "~/src/components/ui",
  }: Pick<
    BuildRegistryOptions,
    | "packages"
    | "dependencyManifests"
    | "templatesDir"
    | "docsDir"
    | "targetDir"
  > = {},
): Promise<BuildContext> {
  const root = await realpath(rawRoot);
  if (!packages.length)
    throw Error("Registry generation requires at least one component source.");
  if (
    !targetDir.startsWith("~/") ||
    targetDir.endsWith("/") ||
    targetDir.split("/").some((part) => part === ".." || part === ".")
  )
    throw Error(`Invalid component installation target: ${targetDir}`);

  const sharedManifests = await Promise.all(
    dependencyManifests.map(async (manifestPath) => {
      const path = resolve(root, manifestPath);
      return (await isFile(path)) ? readJson<RegistryManifest>(path) : {};
    }),
  );
  const declaredShared = Object.assign(
    {},
    ...sharedManifests.flatMap((manifest) => [
      manifest.peerDependencies ?? {},
      manifest.dependencies ?? {},
    ]),
  );

  const sources = await Promise.all(
    packages.map(
      async ({ packagePath, componentsPath, nameOverrides, runnersPath, type = "registry:component", types = {}, target = targetDir, discovery = "directories" }) => {
        const packageRoot = await realpath(resolve(root, packagePath));
        const relativePackage = relative(root, packageRoot);
        if (
          relativePackage === ".." ||
          relativePackage.startsWith("../") ||
          relativePackage.startsWith("..\\")
        )
          throw Error(`Registry package escapes the workspace: ${packagePath}`);

        const manifestPath = resolve(packageRoot, "package.json");
        const manifest: RegistryManifest = (await isFile(manifestPath))
          ? await readJson<RegistryManifest>(manifestPath)
          : {};
        const sourceRoot = resolve(packageRoot, "src");
        const componentRoot = resolve(
          packageRoot,
          componentsPath ?? "src/components",
        );
        const relativeComponents = relative(sourceRoot, componentRoot);
        if (
          relativeComponents === ".." ||
          relativeComponents.startsWith("../") ||
          relativeComponents.startsWith("..\\")
        )
          throw Error(
            `Registry component directory is outside src: ${componentsPath}`,
          );

        return {
          sourceRoot,
          componentRoot,
          type,
          discovery,
          types,
          target,
          nameOverrides: nameOverrides ?? {},
          runnersRoot: runnersPath
            ? resolve(packageRoot, runnersPath)
            : undefined,
          declared: {
            ...declaredShared,
            ...manifest.peerDependencies,
            ...manifest.dependencies,
            ...manifest.registryDependencies,
          },
        };
      },
    ),
  );

  return {
    root,
    sources,
    templateRoot:
      templatesDir === false ? undefined : resolve(root, templatesDir),
    docsRoot: docsDir === false ? undefined : resolve(root, docsDir),
    targetDir,
  };
}
