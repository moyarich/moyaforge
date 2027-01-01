import { mkdtemp, mkdir, writeFile, rm, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { compile } from "@mdx-js/mdx";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createMdxOptions } from "../../../dist/index.js";
import {
  createPreviewCodeRegistry,
  createPreviewCodePlugin,
  resolvePreviewCodeSource,
} from "../../../dist/vite/plugin.js";

const sources = { docs: { base: "docs" } };
const pages = [{ source: "docs", file: "guide/page.mdx" }];

describe("component resolution", () => {
  let root;
  const results = {
    usesTheDocumentationDirectoryAsTheDefaultComponentRoot: [],
    assignsARegistryKeyRelativeToTheRegisteredComponentRoot: [],
    recordsTheRegisteredComponentRootAsTheModuleBase: [],
    mapsTheRegisteredComponentKeyToItsSourceFile: [],
    resolvesANamedExportFromARegisteredComponentFile: [],
    resolvesNestedComponentFilesWithinARegisteredRoot: [],
    resolvesExamplesRelativeToTheAuthoredDocumentationPage: [],
    rejectsComponentReferencesOutsideRegisteredComponentRoots: [],
    rejectsSymlinksThatEscapeRegisteredComponentRoots: [],
    rejectsInvalidNamedExportIdentifiers: [],
    includesRegisteredComponentsInTheVirtualComponentModule: [],
    acceptsDirectPreviewModuleIDsInThePluginLoadFilter: [],
    exportsTheSelectedNamedComponentAsTheDefaultPreview: [],
    rejectsDirectPreviewRequestsForUnregisteredComponents: [],
    compilesPreviewDirectivesIntoImportsOfTheSelectedComponent: [],
    preservesLocalExampleResolutionWhenDocumentationRootsOverlap: [],
    retainsExistingDocumentationModulesWhenRootsOverlap: [],
    usesDocumentationRootsWhenNoAdditionalRootsAreRegistered: [],
    doesNotRegisterExternalComponentsWithoutExplicitRoots: [],
    rejectsExternalComponentPathsWithoutExplicitRegistration: [],
    throwsWhenAConfiguredComponentRootDoesNotExist: [],
  };

  beforeAll(async () => {
    root = await mkdtemp(join(tmpdir(), "moyaforge-preview-roots-"));
    const docs = join(root, "docs/guide");
    const components = join(root, "ui/components");
    await mkdir(docs, { recursive: true });
    await mkdir(join(components, "CodeBlock"), { recursive: true });
    await mkdir(join(components, "nested"), { recursive: true });
    await mkdir(join(root, "private"), { recursive: true });
    const page = join(docs, "page.mdx");
    const shared = join(components, "CodeBlock/CodeBlock.tsx");
    const hidden = join(root, "private/Hidden.tsx");
    await writeFile(page, "# Guide");
    await writeFile(
      join(docs, "Example.tsx"),
      "export default function Example() { return null; }",
    );
    await writeFile(shared, "export function CodeBlock() { return null; }");
    await writeFile(
      join(components, "nested/Greeting.tsx"),
      "export default function Greeting() { return null; }",
    );
    await writeFile(
      hidden,
      "export default function Hidden() { return null; }",
    );
    await symlink(hidden, join(components, "Secret.tsx"));

    for (const resolutionScope of ["directory", "source", "global"]) {
      const context = createPreviewCodeRegistry({
        root,
        sources,
        pages,
        resolutionScope,
      });
      results.usesTheDocumentationDirectoryAsTheDefaultComponentRoot.push({ actual: context.componentRoots, expected: [docs] });
      const plugin = createPreviewCodePlugin({
        codePreview: context,
        componentRoots: [...context.componentRoots, "ui/components"],
      });
      results.assignsARegistryKeyRelativeToTheRegisteredComponentRoot.push(context.keysByPath.get(shared));
      results.recordsTheRegisteredComponentRootAsTheModuleBase.push({ actual: context.basesByPath.get(shared), expected: components });
      results.mapsTheRegisteredComponentKeyToItsSourceFile.push({ actual: context.modules.get("component-root-0/CodeBlock/CodeBlock.tsx"), expected: shared });
      const resolveComponent = (reference) =>
        resolvePreviewCodeSource({ context, reference, authoredFile: page });

      results.resolvesANamedExportFromARegisteredComponentFile.push(resolveComponent(
            "../../ui/components/CodeBlock/CodeBlock.tsx#CodeBlock",
          ));
      results.resolvesNestedComponentFilesWithinARegisteredRoot.push(resolveComponent("../../ui/components/nested/Greeting.tsx"));
      results.resolvesExamplesRelativeToTheAuthoredDocumentationPage.push(resolveComponent("./Example.tsx"));
      results.rejectsComponentReferencesOutsideRegisteredComponentRoots.push(resolveComponent("../../private/Hidden.tsx"));
      results.rejectsSymlinksThatEscapeRegisteredComponentRoots.push(resolveComponent("../../ui/components/Secret.tsx"));
      results.rejectsInvalidNamedExportIdentifiers.push(resolveComponent(
            "../../ui/components/CodeBlock/CodeBlock.tsx#Bad;Name",
          ));

      const componentId = plugin.resolveId(
        "virtual:moyaforge-mdx/preview-code-components",
      );
      const code = await plugin.load.handler(componentId);
      console.log("Resolution scope:", resolutionScope);
      console.log("Registered components:", [...context.modules.keys()]);
      console.log("Resolved references:", {
        example: resolveComponent("./Example.tsx"),
        hidden: resolveComponent("../../private/Hidden.tsx"),
        secret: resolveComponent("../../ui/components/Secret.tsx"),
      });
      results.includesRegisteredComponentsInTheVirtualComponentModule.push(code);

      const directId = plugin.resolveId(
        "virtual:moyaforge-mdx/preview-example/" +
          encodeURIComponent(
            "component-root-0/CodeBlock/CodeBlock.tsx#CodeBlock",
          ),
      );
      results.acceptsDirectPreviewModuleIDsInThePluginLoadFilter.push(plugin.load.filter.id.test(directId));
      results.exportsTheSelectedNamedComponentAsTheDefaultPreview.push(await plugin.load.handler(directId));
      results.rejectsDirectPreviewRequestsForUnregisteredComponents.push(() =>
            plugin.load.handler(
              plugin.resolveId(
                "virtual:moyaforge-mdx/preview-example/" +
                  encodeURIComponent("private/Hidden.tsx"),
              ),
            ));

      const compiled = String(
        await compile(
          {
            path: page,
            value:
              '::::preview-code[Shared]{component="../../ui/components/CodeBlock/CodeBlock.tsx#CodeBlock"}\n\n::::',
          },
          createMdxOptions({
            componentMappings: {
              "preview-code": {
                component: "PreviewCode",
                directPreviewCode: true,
                resolvePreviewCodeComponent: (reference, authoredFile) =>
                  resolvePreviewCodeSource({
                    context,
                    reference,
                    authoredFile,
                  }),
              },
            },
          }),
        ),
      );
      console.log(
        "Compiled preview imports:",
        compiled.match(/virtual:moyaforge-mdx\/preview-example\/[^"\s]+/g),
      );
      results.compilesPreviewDirectivesIntoImportsOfTheSelectedComponent.push(compiled.includes(
            "virtual:moyaforge-mdx/preview-example/" +
              encodeURIComponent(
                "component-root-0/CodeBlock/CodeBlock.tsx#CodeBlock",
              ),
          ));
    }

    // Explicitly registering a documentation root keeps its pre-existing
    // sibling registry entries rather than replacing or deleting them.
    const overlapping = createPreviewCodeRegistry({
      root,
      sources,
      pages,
      resolutionScope: "directory",
    });
    createPreviewCodePlugin({
      codePreview: overlapping,
      componentRoots: [...overlapping.componentRoots, "docs"],
    });
    results.preservesLocalExampleResolutionWhenDocumentationRootsOverlap.push(resolvePreviewCodeSource({
          context: overlapping,
          reference: "./Example.tsx",
          authoredFile: page,
        }));
    results.retainsExistingDocumentationModulesWhenRootsOverlap.push({ actual: overlapping.modules.get("docs/guide/Example.tsx"), expected: join(docs, "Example.tsx") });

    const noRoots = createPreviewCodeRegistry({ root, sources, pages });
    const defaultRoots = [...noRoots.componentRoots];
    results.usesDocumentationRootsWhenNoAdditionalRootsAreRegistered.push({ actual: defaultRoots, expected: [docs] });
    createPreviewCodePlugin({ codePreview: noRoots });
    results.doesNotRegisterExternalComponentsWithoutExplicitRoots.push(noRoots.registeredComponents.size);
    results.rejectsExternalComponentPathsWithoutExplicitRegistration.push(resolvePreviewCodeSource({
          context: noRoots,
          reference: "../../ui/components/CodeBlock/CodeBlock.tsx",
          authoredFile: page,
        }));
    results.throwsWhenAConfiguredComponentRootDoesNotExist.push(() =>
          createPreviewCodePlugin({
            codePreview: noRoots,
            componentRoots: ["missing"],
          }));
  });

  afterAll(async () => {
    if (root) await rm(root, { recursive: true, force: true });
  });

  it("uses the documentation directory as the default component root", async () => {
    expect(results.usesTheDocumentationDirectoryAsTheDefaultComponentRoot.length).toBeGreaterThan(0);
    for (const { actual, expected } of results.usesTheDocumentationDirectoryAsTheDefaultComponentRoot) {
      expect(actual).toEqual(expected);
    }
  });

  it("assigns a registry key relative to the registered component root", async () => {
    expect(results.assignsARegistryKeyRelativeToTheRegisteredComponentRoot.length).toBeGreaterThan(0);
    for (const actual of results.assignsARegistryKeyRelativeToTheRegisteredComponentRoot) {
      expect(actual).toBe("component-root-0/CodeBlock/CodeBlock.tsx");
    }
  });

  it("records the registered component root as the module base", async () => {
    expect(results.recordsTheRegisteredComponentRootAsTheModuleBase.length).toBeGreaterThan(0);
    for (const { actual, expected } of results.recordsTheRegisteredComponentRootAsTheModuleBase) {
      expect(actual).toBe(expected);
    }
  });

  it("maps the registered component key to its source file", async () => {
    expect(results.mapsTheRegisteredComponentKeyToItsSourceFile.length).toBeGreaterThan(0);
    for (const { actual, expected } of results.mapsTheRegisteredComponentKeyToItsSourceFile) {
      expect(actual).toBe(expected);
    }
  });

  it("resolves a named export from a registered component file", async () => {
    expect(results.resolvesANamedExportFromARegisteredComponentFile.length).toBeGreaterThan(0);
    for (const actual of results.resolvesANamedExportFromARegisteredComponentFile) {
      expect(actual).toBe("component-root-0/CodeBlock/CodeBlock.tsx#CodeBlock");
    }
  });

  it("resolves nested component files within a registered root", async () => {
    expect(results.resolvesNestedComponentFilesWithinARegisteredRoot.length).toBeGreaterThan(0);
    for (const actual of results.resolvesNestedComponentFilesWithinARegisteredRoot) {
      expect(actual).toBe("component-root-0/nested/Greeting.tsx");
    }
  });

  it("resolves examples relative to the authored documentation page", async () => {
    expect(results.resolvesExamplesRelativeToTheAuthoredDocumentationPage.length).toBeGreaterThan(0);
    for (const actual of results.resolvesExamplesRelativeToTheAuthoredDocumentationPage) {
      expect(actual).toBe("docs/guide/Example.tsx");
    }
  });

  it("rejects component references outside registered component roots", async () => {
    expect(results.rejectsComponentReferencesOutsideRegisteredComponentRoots.length).toBeGreaterThan(0);
    for (const actual of results.rejectsComponentReferencesOutsideRegisteredComponentRoots) {
      expect(actual).toBe(undefined);
    }
  });

  it("rejects symlinks that escape registered component roots", async () => {
    expect(results.rejectsSymlinksThatEscapeRegisteredComponentRoots.length).toBeGreaterThan(0);
    for (const actual of results.rejectsSymlinksThatEscapeRegisteredComponentRoots) {
      expect(actual).toBe(undefined);
    }
  });

  it("rejects invalid named export identifiers", async () => {
    expect(results.rejectsInvalidNamedExportIdentifiers.length).toBeGreaterThan(0);
    for (const actual of results.rejectsInvalidNamedExportIdentifiers) {
      expect(actual).toBe(undefined);
    }
  });

  it("includes registered components in the virtual component module", async () => {
    expect(results.includesRegisteredComponentsInTheVirtualComponentModule.length).toBeGreaterThan(0);
    for (const actual of results.includesRegisteredComponentsInTheVirtualComponentModule) {
      expect(actual).toMatch(/component-root-0\/CodeBlock\/CodeBlock\.tsx/);
    }
  });

  it("omits private files and escaping symlinks from the virtual module", async () => {
    expect(results.includesRegisteredComponentsInTheVirtualComponentModule.length).toBeGreaterThan(0);
    for (const actual of results.includesRegisteredComponentsInTheVirtualComponentModule) {
      expect(actual).not.toMatch(/Hidden\.tsx|Secret\.tsx/);
    }
  });

  it("accepts direct preview module IDs in the plugin load filter", async () => {
    expect(results.acceptsDirectPreviewModuleIDsInThePluginLoadFilter.length).toBeGreaterThan(0);
    for (const actual of results.acceptsDirectPreviewModuleIDsInThePluginLoadFilter) {
      expect(actual).toBeTruthy();
    }
  });

  it("exports the selected named component as the default preview", async () => {
    expect(results.exportsTheSelectedNamedComponentAsTheDefaultPreview.length).toBeGreaterThan(0);
    for (const actual of results.exportsTheSelectedNamedComponentAsTheDefaultPreview) {
      expect(actual).toMatch(/export \{ CodeBlock as default \}/);
    }
  });

  it("rejects direct preview requests for unregistered components", async () => {
    expect(results.rejectsDirectPreviewRequestsForUnregisteredComponents.length).toBeGreaterThan(0);
    for (const actual of results.rejectsDirectPreviewRequestsForUnregisteredComponents) {
      await expect(actual).rejects.toThrow(/Unknown preview component/);
    }
  });

  it("compiles preview directives into imports of the selected component", async () => {
    expect(results.compilesPreviewDirectivesIntoImportsOfTheSelectedComponent.length).toBeGreaterThan(0);
    for (const actual of results.compilesPreviewDirectivesIntoImportsOfTheSelectedComponent) {
      expect(actual).toBeTruthy();
    }
  });

  it("preserves local example resolution when documentation roots overlap", async () => {
    expect(results.preservesLocalExampleResolutionWhenDocumentationRootsOverlap.length).toBeGreaterThan(0);
    for (const actual of results.preservesLocalExampleResolutionWhenDocumentationRootsOverlap) {
      expect(actual).toBe("docs/guide/Example.tsx");
    }
  });

  it("retains existing documentation modules when roots overlap", async () => {
    expect(results.retainsExistingDocumentationModulesWhenRootsOverlap.length).toBeGreaterThan(0);
    for (const { actual, expected } of results.retainsExistingDocumentationModulesWhenRootsOverlap) {
      expect(actual).toBe(expected);
    }
  });

  it("uses documentation roots when no additional roots are registered", async () => {
    expect(results.usesDocumentationRootsWhenNoAdditionalRootsAreRegistered.length).toBeGreaterThan(0);
    for (const { actual, expected } of results.usesDocumentationRootsWhenNoAdditionalRootsAreRegistered) {
      expect(actual).toEqual(expected);
    }
  });

  it("does not register external components without explicit roots", async () => {
    expect(results.doesNotRegisterExternalComponentsWithoutExplicitRoots.length).toBeGreaterThan(0);
    for (const actual of results.doesNotRegisterExternalComponentsWithoutExplicitRoots) {
      expect(actual).toBe(0);
    }
  });

  it("rejects external component paths without explicit registration", async () => {
    expect(results.rejectsExternalComponentPathsWithoutExplicitRegistration.length).toBeGreaterThan(0);
    for (const actual of results.rejectsExternalComponentPathsWithoutExplicitRegistration) {
      expect(actual).toBe(undefined);
    }
  });

  it("throws when a configured component root does not exist", async () => {
    expect(results.throwsWhenAConfiguredComponentRootDoesNotExist.length).toBeGreaterThan(0);
    for (const actual of results.throwsWhenAConfiguredComponentRootDoesNotExist) {
      expect(actual).toThrow(/Invalid preview-code component root/);
    }
  });
});
