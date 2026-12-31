import { defineRegistryConfig } from "./scripts/build-registry/config.ts";

export default defineRegistryConfig({
  name: "moyaforge",
  homepage: "https://github.com/moyarich/moyaforge",
  packages: [
    {
      packagePath: "packages/moyaforge-ui",
      componentsPath: "src/routing",
      discovery: "files",
      type: "registry:component",
      target: "~/src/routing",
    },
    { packagePath: "packages/moyaforge-ui", runnersPath: "src/runners", type: "registry:ui", types: { DocumentationSite: "registry:block", DocsLayout: "registry:block", DocsShellFocused: "registry:block", DocsShellWide: "registry:block" } },
    {
      packagePath: "packages/moyaforge-monaco",
      nameOverrides: { MonacoEditorTypeFox: "monaco-editor-typefox" },
    },
  ],
  dependencyManifests: ["packages/moyaforge/package.json"],
  templatesDir: false,
  docsDir: false,
  outputFile: "registry.json",
  targetDir: "~/src/components/ui",
  legacyStylesDir: "registry/styles",
});
