export {
  DEFAULT_MOYAFORGE_PATHS,
  defineMoyaForgeConfig,
  type MoyaForgeMode,
  type MoyaForgeSiteConfig,
  type MoyaForgeContentConfig,
  type MoyaForgeConfig,
} from "./framework.js";

// Framework-only helpers. Install UI components from the source registry.
export * from "./utils/content/index.js";
export * from "./utils/navigation/index.js";

export { resolveDocumentationHref, type DocumentationRoute } from "./routing/documentation-links.js";
export { createContentRouting } from "./routing/createContentRouting.js";
