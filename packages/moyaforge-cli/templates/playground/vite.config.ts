import { monacoReactTypesPlugin } from "@moyarich/moyaforge-monaco/vite/monacoReactTypesPlugin";
import { defineConfig, searchForWorkspaceRoot } from "vite";
import { resolve } from "node:path";
import react from "@vitejs/plugin-react";
import mdx from "@mdx-js/rollup";
import rehypeShiki from "@shikijs/rehype";
import type { ShikiTransformer } from "shiki";
import {
  createContentDiscovery,
  createMdxOptions,
  remarkRewriteSourceLinks,
} from "@moyarich/moyaforge-mdx";
import { createPreviewCodePlugin, createPreviewCodeRegistry, mdxRegistryPlugin, resolvePreviewCodeSource } from "@moyarich/moyaforge-mdx/vite";
__SEARCH_PLUGIN_IMPORT__
import registry from "./registry.config.js";

const contentRoot = import.meta.dirname;
const importAliases = __IMPORT_ALIASES__;
const discovery = createContentDiscovery(registry, contentRoot);
const { registry: discovered } = await discovery.get();

const codePreview = createPreviewCodeRegistry({
  root: contentRoot,
  sources: registry.sources,
  pages: discovered.pages,
  resolutionScope: "global",
  outOfRoot: "allow",
});

const compileMdx = mdx(createMdxOptions({
  mermaid: true,
  // Only repository-controlled docs may use raw CSS previews.
  allowInlinePreviewStyles: true,
  additionalRemarkPlugins: [[remarkRewriteSourceLinks, {
    config: registry,
    root: contentRoot,
    routes: discovered.routes,
  }]],
  componentMappings: {
    card: { component: "Card", titleProp: "title" },
    "preview-code-editor": { component: "PreviewCodeEditor", titleProp: "title", editableCode: true },
    "preview-code": {
      component: "PreviewCode",
      directPreviewCode: true,
      titleProp: "title",
      localSources: true,
      registerInlineReact: codePreview.inlineReact.register,
      resolvePreviewCodeComponent: (reference, authoredFile) => resolvePreviewCodeSource({ context: codePreview, reference, authoredFile }),
    },
    "*": { component: "CustomBlock", typeProp: "type", titleProp: "title" },
    "code-group": { component: "CodeGroup", childType: "tab", childComponent: "CodeTab" },
  },
  highlightingPlugin: [rehypeShiki, {
    themes: { light: "github-light", dark: "github-dark" },
    fallbackLanguage: "text",
    transformers: [{
      name: "moyaforge-code-language",
      pre(node) {
        node.properties["data-language"] = this.options.lang;
        const filename = /(?:^|\s)filename="([^"]+)"/.exec(this.options.meta?.__raw ?? "")?.[1];
        if (filename) node.properties["data-filename"] = filename;
      },
    } satisfies ShikiTransformer],
  }],
}));
export default defineConfig({
  root: contentRoot,
  server: {
    fs: { allow: [searchForWorkspaceRoot(resolve(contentRoot, "__PROJECT_ROOT__")), resolve(contentRoot, registry.sources.docs.base)] },
  },
  resolve: {
    dedupe: ["react", "react-dom", "@mdx-js/react"],
    // Specific aliases precede the generic @ alias.
    alias: Object.entries(importAliases)
      .sort(([a], [b]) => b.length - a.length)
      .map(([find, path]) => ({ find, replacement: resolve(contentRoot, path) })),
  },
  plugins: [
    monacoReactTypesPlugin(resolve(contentRoot, "__PROJECT_ROOT__")),
    createPreviewCodePlugin({ codePreview }),
    mdxRegistryPlugin({ discovery, registry, root: contentRoot }),
    __SEARCH_PLUGIN__
    {
      ...compileMdx,
      enforce: "pre",
      async transform(code, id) {
        if (id.split("?")[1]?.split("&").includes("raw")) return;
        if (!("transform" in compileMdx))
          throw new Error("MDX plugin must expose a transform");
        const transform = compileMdx.transform;
        if (typeof transform !== "function")
          throw new Error("MDX plugin must expose a callable transform");
        const result = await transform.call(this, code, id);
        if (!result) return;
        // MDX emits a flat source map; Rollup also permits indexed maps, which Vite does not accept.
        const map = result.map;
        if (map && typeof map === "object" && "sections" in map)
          throw new Error(`Unexpected indexed MDX source map: ${id}`);
        return { code: result.code, map };
      },
    },
    react({ include: /\.(?:js|jsx|md|mdx|ts|tsx)$/ }),
  ],
  worker: { format: "es" },
  base: process.env.VITE_BASE_PATH || process.env.PAGES_BASE_PATH || "/",
  build: { outDir: "dist", emptyOutDir: true },
});
