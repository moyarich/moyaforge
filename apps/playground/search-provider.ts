import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { createContentManifest, createContentDiscovery, type ContentSourcesConfig } from "@moyarich/moyaforge-mdx";

export function createSearchProvider(registry: ContentSourcesConfig, root: string, discovery = createContentDiscovery(registry, root)) {
  return {
    watchRoots: Object.values(registry.sources).map(source => resolve(root, source.base)),
    shouldInvalidate: (file: string) => /\.mdx?$/.test(file),
    onInvalidate: () => discovery.invalidate(),
    async getDocuments() {
      return Promise.all(createContentManifest(await discovery.get()).map(async page => ({
        key: page.source + "/" + page.file,
        title: page.title,
        description: page.description ?? "",
        body: (await readFile(resolve(root, registry.sources[page.source].base, page.file), "utf8"))
          .replace(/^---\s*\n[\s\S]*?\n---\s*/, " ")
          .replace(/\x60{3}[\s\S]*?\x60{3}/g, " ")
          .replace(/<[^>]+>/g, " ")
          .replace(/[{}#*\x60_\[\]()]/g, " ")
          .replace(/\s+/g, " ").trim(),
      })));
    },
  };
}
