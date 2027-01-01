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
  const checks = {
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
    omitsPrivateFilesAndEscapingSymlinksFromTheVirtualModule: [],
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
      checks.usesTheDocumentationDirectoryAsTheDefaultComponentRoot.push(async () => {
        expect(context.componentRoots).toEqual([docs]);
      });
      const plugin = createPreviewCodePlugin({
        codePreview: context,
        componentRoots: [...context.componentRoots, "ui/components"],
      });
      checks.assignsARegistryKeyRelativeToTheRegisteredComponentRoot.push(async () => {
        expect(context.keysByPath.get(shared)).toBe("component-root-0/CodeBlock/CodeBlock.tsx");
      });
      checks.recordsTheRegisteredComponentRootAsTheModuleBase.push(async () => {
        expect(context.basesByPath.get(shared)).toBe(components);
      });
      checks.mapsTheRegisteredComponentKeyToItsSourceFile.push(async () => {
        expect(context.modules.get("component-root-0/CodeBlock/CodeBlock.tsx")).toBe(shared);
      });
      const resolveComponent = (reference) =>
        resolvePreviewCodeSource({ context, reference, authoredFile: page });

      checks.resolvesANamedExportFromARegisteredComponentFile.push(async () => {
        expect(resolveComponent(
            "../../ui/components/CodeBlock/CodeBlock.tsx#CodeBlock",
          )).toBe("component-root-0/CodeBlock/CodeBlock.tsx#CodeBlock");
      });
      checks.resolvesNestedComponentFilesWithinARegisteredRoot.push(async () => {
        expect(resolveComponent("../../ui/components/nested/Greeting.tsx")).toBe("component-root-0/nested/Greeting.tsx");
      });
      checks.resolvesExamplesRelativeToTheAuthoredDocumentationPage.push(async () => {
        expect(resolveComponent("./Example.tsx")).toBe("docs/guide/Example.tsx");
      });
      checks.rejectsComponentReferencesOutsideRegisteredComponentRoots.push(async () => {
        expect(resolveComponent("../../private/Hidden.tsx")).toBe(undefined);
      });
      checks.rejectsSymlinksThatEscapeRegisteredComponentRoots.push(async () => {
        expect(resolveComponent("../../ui/components/Secret.tsx")).toBe(undefined);
      });
      checks.rejectsInvalidNamedExportIdentifiers.push(async () => {
        expect(resolveComponent(
            "../../ui/components/CodeBlock/CodeBlock.tsx#Bad;Name",
          )).toBe(undefined);
      });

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
      checks.includesRegisteredComponentsInTheVirtualComponentModule.push(async () => {
        expect(code).toMatch(/component-root-0\/CodeBlock\/CodeBlock\.tsx/);
      });
      checks.omitsPrivateFilesAndEscapingSymlinksFromTheVirtualModule.push(async () => {
        expect(code).not.toMatch(/Hidden\.tsx|Secret\.tsx/);
      });

      const directId = plugin.resolveId(
        "virtual:moyaforge-mdx/preview-example/" +
          encodeURIComponent(
            "component-root-0/CodeBlock/CodeBlock.tsx#CodeBlock",
          ),
      );
      checks.acceptsDirectPreviewModuleIDsInThePluginLoadFilter.push(async () => {
        expect(plugin.load.filter.id.test(directId)).toBeTruthy();
      });
      checks.exportsTheSelectedNamedComponentAsTheDefaultPreview.push(async () => {
        expect(await plugin.load.handler(directId)).toMatch(/export \{ CodeBlock as default \}/);
      });
      checks.rejectsDirectPreviewRequestsForUnregisteredComponents.push(async () => {
        await expect(() =>
            plugin.load.handler(
              plugin.resolveId(
                "virtual:moyaforge-mdx/preview-example/" +
                  encodeURIComponent("private/Hidden.tsx"),
              ),
            )).rejects.toThrow(/Unknown preview component/);
      });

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
      checks.compilesPreviewDirectivesIntoImportsOfTheSelectedComponent.push(async () => {
        expect(compiled.includes(
            "virtual:moyaforge-mdx/preview-example/" +
              encodeURIComponent(
                "component-root-0/CodeBlock/CodeBlock.tsx#CodeBlock",
              ),
          )).toBeTruthy();
      });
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
    checks.preservesLocalExampleResolutionWhenDocumentationRootsOverlap.push(async () => {
      expect(resolvePreviewCodeSource({
          context: overlapping,
          reference: "./Example.tsx",
          authoredFile: page,
        })).toBe("docs/guide/Example.tsx");
    });
    checks.retainsExistingDocumentationModulesWhenRootsOverlap.push(async () => {
      expect(overlapping.modules.get("docs/guide/Example.tsx")).toBe(join(docs, "Example.tsx"));
    });

    const noRoots = createPreviewCodeRegistry({ root, sources, pages });
    const defaultRoots = [...noRoots.componentRoots];
    checks.usesDocumentationRootsWhenNoAdditionalRootsAreRegistered.push(async () => {
      expect(defaultRoots).toEqual([docs]);
    });
    createPreviewCodePlugin({ codePreview: noRoots });
    checks.doesNotRegisterExternalComponentsWithoutExplicitRoots.push(async () => {
      expect(noRoots.registeredComponents.size).toBe(0);
    });
    checks.rejectsExternalComponentPathsWithoutExplicitRegistration.push(async () => {
      expect(resolvePreviewCodeSource({
          context: noRoots,
          reference: "../../ui/components/CodeBlock/CodeBlock.tsx",
          authoredFile: page,
        })).toBe(undefined);
    });
    checks.throwsWhenAConfiguredComponentRootDoesNotExist.push(async () => {
      expect(() =>
          createPreviewCodePlugin({
            codePreview: noRoots,
            componentRoots: ["missing"],
          })).toThrow(/Invalid preview-code component root/);
    });
  });

  afterAll(async () => {
    if (root) await rm(root, { recursive: true, force: true });
  });

  it("uses the documentation directory as the default component root", async () => {
    expect(checks.usesTheDocumentationDirectoryAsTheDefaultComponentRoot.length).toBeGreaterThan(0);
    for (const check of checks.usesTheDocumentationDirectoryAsTheDefaultComponentRoot) await check();
  });

  it("assigns a registry key relative to the registered component root", async () => {
    expect(checks.assignsARegistryKeyRelativeToTheRegisteredComponentRoot.length).toBeGreaterThan(0);
    for (const check of checks.assignsARegistryKeyRelativeToTheRegisteredComponentRoot) await check();
  });

  it("records the registered component root as the module base", async () => {
    expect(checks.recordsTheRegisteredComponentRootAsTheModuleBase.length).toBeGreaterThan(0);
    for (const check of checks.recordsTheRegisteredComponentRootAsTheModuleBase) await check();
  });

  it("maps the registered component key to its source file", async () => {
    expect(checks.mapsTheRegisteredComponentKeyToItsSourceFile.length).toBeGreaterThan(0);
    for (const check of checks.mapsTheRegisteredComponentKeyToItsSourceFile) await check();
  });

  it("resolves a named export from a registered component file", async () => {
    expect(checks.resolvesANamedExportFromARegisteredComponentFile.length).toBeGreaterThan(0);
    for (const check of checks.resolvesANamedExportFromARegisteredComponentFile) await check();
  });

  it("resolves nested component files within a registered root", async () => {
    expect(checks.resolvesNestedComponentFilesWithinARegisteredRoot.length).toBeGreaterThan(0);
    for (const check of checks.resolvesNestedComponentFilesWithinARegisteredRoot) await check();
  });

  it("resolves examples relative to the authored documentation page", async () => {
    expect(checks.resolvesExamplesRelativeToTheAuthoredDocumentationPage.length).toBeGreaterThan(0);
    for (const check of checks.resolvesExamplesRelativeToTheAuthoredDocumentationPage) await check();
  });

  it("rejects component references outside registered component roots", async () => {
    expect(checks.rejectsComponentReferencesOutsideRegisteredComponentRoots.length).toBeGreaterThan(0);
    for (const check of checks.rejectsComponentReferencesOutsideRegisteredComponentRoots) await check();
  });

  it("rejects symlinks that escape registered component roots", async () => {
    expect(checks.rejectsSymlinksThatEscapeRegisteredComponentRoots.length).toBeGreaterThan(0);
    for (const check of checks.rejectsSymlinksThatEscapeRegisteredComponentRoots) await check();
  });

  it("rejects invalid named export identifiers", async () => {
    expect(checks.rejectsInvalidNamedExportIdentifiers.length).toBeGreaterThan(0);
    for (const check of checks.rejectsInvalidNamedExportIdentifiers) await check();
  });

  it("includes registered components in the virtual component module", async () => {
    expect(checks.includesRegisteredComponentsInTheVirtualComponentModule.length).toBeGreaterThan(0);
    for (const check of checks.includesRegisteredComponentsInTheVirtualComponentModule) await check();
  });

  it("omits private files and escaping symlinks from the virtual module", async () => {
    expect(checks.omitsPrivateFilesAndEscapingSymlinksFromTheVirtualModule.length).toBeGreaterThan(0);
    for (const check of checks.omitsPrivateFilesAndEscapingSymlinksFromTheVirtualModule) await check();
  });

  it("accepts direct preview module IDs in the plugin load filter", async () => {
    expect(checks.acceptsDirectPreviewModuleIDsInThePluginLoadFilter.length).toBeGreaterThan(0);
    for (const check of checks.acceptsDirectPreviewModuleIDsInThePluginLoadFilter) await check();
  });

  it("exports the selected named component as the default preview", async () => {
    expect(checks.exportsTheSelectedNamedComponentAsTheDefaultPreview.length).toBeGreaterThan(0);
    for (const check of checks.exportsTheSelectedNamedComponentAsTheDefaultPreview) await check();
  });

  it("rejects direct preview requests for unregistered components", async () => {
    expect(checks.rejectsDirectPreviewRequestsForUnregisteredComponents.length).toBeGreaterThan(0);
    for (const check of checks.rejectsDirectPreviewRequestsForUnregisteredComponents) await check();
  });

  it("compiles preview directives into imports of the selected component", async () => {
    expect(checks.compilesPreviewDirectivesIntoImportsOfTheSelectedComponent.length).toBeGreaterThan(0);
    for (const check of checks.compilesPreviewDirectivesIntoImportsOfTheSelectedComponent) await check();
  });

  it("preserves local example resolution when documentation roots overlap", async () => {
    expect(checks.preservesLocalExampleResolutionWhenDocumentationRootsOverlap.length).toBeGreaterThan(0);
    for (const check of checks.preservesLocalExampleResolutionWhenDocumentationRootsOverlap) await check();
  });

  it("retains existing documentation modules when roots overlap", async () => {
    expect(checks.retainsExistingDocumentationModulesWhenRootsOverlap.length).toBeGreaterThan(0);
    for (const check of checks.retainsExistingDocumentationModulesWhenRootsOverlap) await check();
  });

  it("uses documentation roots when no additional roots are registered", async () => {
    expect(checks.usesDocumentationRootsWhenNoAdditionalRootsAreRegistered.length).toBeGreaterThan(0);
    for (const check of checks.usesDocumentationRootsWhenNoAdditionalRootsAreRegistered) await check();
  });

  it("does not register external components without explicit roots", async () => {
    expect(checks.doesNotRegisterExternalComponentsWithoutExplicitRoots.length).toBeGreaterThan(0);
    for (const check of checks.doesNotRegisterExternalComponentsWithoutExplicitRoots) await check();
  });

  it("rejects external component paths without explicit registration", async () => {
    expect(checks.rejectsExternalComponentPathsWithoutExplicitRegistration.length).toBeGreaterThan(0);
    for (const check of checks.rejectsExternalComponentPathsWithoutExplicitRegistration) await check();
  });

  it("throws when a configured component root does not exist", async () => {
    expect(checks.throwsWhenAConfiguredComponentRootDoesNotExist.length).toBeGreaterThan(0);
    for (const check of checks.throwsWhenAConfiguredComponentRootDoesNotExist) await check();
  });
});
