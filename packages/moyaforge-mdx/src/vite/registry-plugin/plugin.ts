import { resolve, sep } from "node:path";
import type { Plugin } from "vite";
import { discoverContent } from "../../content/discovery.js";
import type { RegistryPluginOptions } from "./options.js";
import {
  createMetadataModule,
  createPageModule,
  findRepositoryRoot,
  resolvedModuleIds,
  virtualModuleIds,
  virtualModules,
} from "./virtual-modules.js";
import { emitStaticPublication } from "./publication.js";

export type {
  RegistrySource,
  RegistryConfiguration,
  RegistryPluginOptions,
} from "./options.js";

/**
 * Expose discovered Markdown and MDX pages through Vite virtual modules.
 * Provides eager and lazy page registries and route metadata. Source changes
 * invalidate cached discovery and trigger a full reload during development.
 * @param options - Content registry, application root and optional shared discovery/publication settings.
 * @returns A Vite plugin to include in the application's plugins array.
 */
export function mdxRegistryPlugin({
  registry,
  root,
  repositoryRoot,
  discovery: sharedDiscovery,
  publication,
}: RegistryPluginOptions): Plugin {
  const appRoot = resolve(root);
  const editRoot = repositoryRoot
    ? resolve(appRoot, repositoryRoot)
    : findRepositoryRoot(appRoot);
  const directories = Object.values(registry.sources).map(
    /** Resolve each configured content source directory for development watching. */ (
      source,
    ) => resolve(appRoot, source.base),
  );

  // Cache one discovery across all virtual modules until a source file changes.
  let pending: ReturnType<typeof discoverContent> | undefined;
  /** Reuse shared discovery when provided; otherwise cache a single discovery promise for all virtual modules. */
  const getContent = () =>
    sharedDiscovery
      ? sharedDiscovery.get()
      : (pending ??= discoverContent(registry, appRoot));
  /** Clear local and shared discovery caches so subsequent loads see updated content. */
  const invalidateContent = () => {
    pending = undefined;
    sharedDiscovery?.invalidate();
  };

  return {
    name: "moyaforge-mdx:registry",
    enforce: "pre",

    resolveId: {
      filter: {
        id: /^virtual:moyaforge-mdx\/(?:registry|lazy-registry|metadata)$/,
      },
      /** Resolve recognized public registry module IDs to internal Vite IDs. */
      handler(id) {
        return virtualModuleIds.includes(id) ? "\0" + id : undefined;
      },
    },

    load: {
      filter: {
        id: /^\0virtual:moyaforge-mdx\/(?:registry|lazy-registry|metadata)$/,
      },
      /** Load the requested eager, lazy or metadata registry module using the current discovery result. */
      async handler(id) {
        const content = await getContent();

        switch (id) {
          case "\0" + virtualModules.registry:
            return createPageModule(content, registry, appRoot, false);
          case "\0" + virtualModules.lazyRegistry:
            return createPageModule(content, registry, appRoot, true);
          case "\0" + virtualModules.metadata:
            return createMetadataModule(content, registry, appRoot, editRoot);
        }
      },
    },

    /** Emit static publication assets when publication is configured. */
    async generateBundle() {
      if (!publication) return;
      await emitStaticPublication(
        /** Forward a generated publication asset to Vite's build context. */ (
          asset,
        ) => this.emitFile(asset),
        await getContent(),
        registry,
        appRoot,
        publication,
      );
    },

    /** Watch configured content directories and register handlers for source additions, edits and removals. */
    configureServer(server) {
      server.watcher.add(directories);

      /** Invalidate discovery and virtual modules and trigger a full reload for changes inside a configured content source. */
      const onSourceChange = (file: string) => {
        const changed = resolve(file);
        const inSourceDirectory = directories.some(
          /** Check whether the changed file belongs to a watched source directory. */ (
            directory,
          ) => changed === directory || changed.startsWith(directory + sep),
        );
        if (!inSourceDirectory) return;

        invalidateContent();
        for (const id of resolvedModuleIds) {
          const module = server.moduleGraph.getModuleById(id);
          if (module) server.moduleGraph.invalidateModule(module);
        }
        server.ws.send({ type: "full-reload" });
      };

      server.watcher.on("add", onSourceChange);
      server.watcher.on("change", onSourceChange);
      server.watcher.on("unlink", onSourceChange);
    },
  };
}
