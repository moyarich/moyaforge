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
    defaultRoots: [],
    componentKeys: [],
    componentBases: [],
    modulePaths: [],
    namedExports: [],
    nestedComponents: [],
    localExamples: [],
    privateReferences: [],
    escapingSymlinks: [],
    invalidExports: [],
    virtualModules: [],
    directModuleFilters: [],
    namedWrappers: [],
    unknownRequests: [],
    compiledImports: [],
    overlappingResolution: undefined,
    overlappingModule: undefined,
    unregisteredRoots: undefined,
    registeredCount: undefined,
    unregisteredReference: undefined,
    invalidRoot: undefined,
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
      results.defaultRoots.push({ actual: context.componentRoots, expected: [docs] });
      const plugin = createPreviewCodePlugin({
        codePreview: context,
        componentRoots: [...context.componentRoots, "ui/components"],
      });
      results.componentKeys.push(context.keysByPath.get(shared));
      results.componentBases.push({ actual: context.basesByPath.get(shared), expected: components });
      results.modulePaths.push({ actual: context.modules.get("component-root-0/CodeBlock/CodeBlock.tsx"), expected: shared });
      const resolveComponent = (reference) =>
        resolvePreviewCodeSource({ context, reference, authoredFile: page });

      results.namedExports.push(resolveComponent(
            "../../ui/components/CodeBlock/CodeBlock.tsx#CodeBlock",
          ));
      results.nestedComponents.push(resolveComponent("../../ui/components/nested/Greeting.tsx"));
      results.localExamples.push(resolveComponent("./Example.tsx"));
      results.privateReferences.push(resolveComponent("../../private/Hidden.tsx"));
      results.escapingSymlinks.push(resolveComponent("../../ui/components/Secret.tsx"));
      results.invalidExports.push(resolveComponent(
            "../../ui/components/CodeBlock/CodeBlock.tsx#Bad;Name",
          ));

      const componentId = plugin.resolveId(
        "virtual:moyaforge-mdx/preview-code-components",
      );
      const code = await plugin.load.handler(componentId);
      console.log("Resolution scope controls where preview components can be discovered; explicitly registered component roots are also available.");
      console.log("Resolution scope:", resolutionScope);
      console.log("Registered component keys identify source modules available to preview directives.");
      console.log("Registered components:", [...context.modules.keys()]);
      console.log("References resolve to registry keys when permitted; references outside allowed roots or through escaping symlinks must not resolve.");
      console.log("Resolved references:", {
        example: resolveComponent("./Example.tsx"),
        hidden: resolveComponent("../../private/Hidden.tsx"),
        secret: resolveComponent("../../ui/components/Secret.tsx"),
      });
      results.virtualModules.push(code);

      const directId = plugin.resolveId(
        "virtual:moyaforge-mdx/preview-example/" +
          encodeURIComponent(
            "component-root-0/CodeBlock/CodeBlock.tsx#CodeBlock",
          ),
      );
      results.directModuleFilters.push(plugin.load.filter.id.test(directId));
      results.namedWrappers.push(await plugin.load.handler(directId));
      results.unknownRequests.push(() =>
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
      console.log("The compiled MDX imports a generated preview module for the selected component and named export.");
      console.log(
        "Compiled preview imports:",
        compiled.match(/virtual:moyaforge-mdx\/preview-example\/[^"\s]+/g),
      );
      results.compiledImports.push(compiled.includes(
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
    results.overlappingResolution = resolvePreviewCodeSource({
          context: overlapping,
          reference: "./Example.tsx",
          authoredFile: page,
        });
    results.overlappingModule = { actual: overlapping.modules.get("docs/guide/Example.tsx"), expected: join(docs, "Example.tsx") };

    const noRoots = createPreviewCodeRegistry({ root, sources, pages });
    const defaultRoots = [...noRoots.componentRoots];
    results.unregisteredRoots = { actual: defaultRoots, expected: [docs] };
    createPreviewCodePlugin({ codePreview: noRoots });
    results.registeredCount = noRoots.registeredComponents.size;
    results.unregisteredReference = resolvePreviewCodeSource({
          context: noRoots,
          reference: "../../ui/components/CodeBlock/CodeBlock.tsx",
          authoredFile: page,
        });
    results.invalidRoot = () =>
          createPreviewCodePlugin({
            codePreview: noRoots,
            componentRoots: ["missing"],
          });
  });

  afterAll(async () => {
    if (root) await rm(root, { recursive: true, force: true });
  });

  it("uses the documentation directory as the default component root", async () => {
    expect(results.defaultRoots.length).toBeGreaterThan(0);
    for (const { actual, expected } of results.defaultRoots) {
      expect(actual).toEqual(expected);
    }
  });

  it("assigns a registry key relative to the registered component root", async () => {
    expect(results.componentKeys.length).toBeGreaterThan(0);
    for (const actual of results.componentKeys) {
      expect(actual).toBe("component-root-0/CodeBlock/CodeBlock.tsx");
    }
  });

  it("records the registered component root as the module base", async () => {
    expect(results.componentBases.length).toBeGreaterThan(0);
    for (const { actual, expected } of results.componentBases) {
      expect(actual).toBe(expected);
    }
  });

  it("maps the registered component key to its source file", async () => {
    expect(results.modulePaths.length).toBeGreaterThan(0);
    for (const { actual, expected } of results.modulePaths) {
      expect(actual).toBe(expected);
    }
  });

  it("resolves a named export from a registered component file", async () => {
    expect(results.namedExports.length).toBeGreaterThan(0);
    for (const actual of results.namedExports) {
      expect(actual).toBe("component-root-0/CodeBlock/CodeBlock.tsx#CodeBlock");
    }
  });

  it("resolves nested component files within a registered root", async () => {
    expect(results.nestedComponents.length).toBeGreaterThan(0);
    for (const actual of results.nestedComponents) {
      expect(actual).toBe("component-root-0/nested/Greeting.tsx");
    }
  });

  it("resolves examples relative to the authored documentation page", async () => {
    expect(results.localExamples.length).toBeGreaterThan(0);
    for (const actual of results.localExamples) {
      expect(actual).toBe("docs/guide/Example.tsx");
    }
  });

  it("rejects component references outside registered component roots", async () => {
    expect(results.privateReferences.length).toBeGreaterThan(0);
    for (const actual of results.privateReferences) {
      expect(actual).toBe(undefined);
    }
  });

  it("rejects symlinks that escape registered component roots", async () => {
    expect(results.escapingSymlinks.length).toBeGreaterThan(0);
    for (const actual of results.escapingSymlinks) {
      expect(actual).toBe(undefined);
    }
  });

  it("rejects invalid named export identifiers", async () => {
    expect(results.invalidExports.length).toBeGreaterThan(0);
    for (const actual of results.invalidExports) {
      expect(actual).toBe(undefined);
    }
  });

  it("includes registered components in the virtual component module", async () => {
    expect(results.virtualModules.length).toBeGreaterThan(0);
    for (const actual of results.virtualModules) {
      expect(actual).toMatch(/component-root-0\/CodeBlock\/CodeBlock\.tsx/);
    }
  });

  it("omits private files and escaping symlinks from the virtual module", async () => {
    expect(results.virtualModules.length).toBeGreaterThan(0);
    for (const actual of results.virtualModules) {
      expect(actual).not.toMatch(/Hidden\.tsx|Secret\.tsx/);
    }
  });

  it("accepts direct preview module IDs in the plugin load filter", async () => {
    expect(results.directModuleFilters.length).toBeGreaterThan(0);
    for (const actual of results.directModuleFilters) {
      expect(actual).toBeTruthy();
    }
  });

  it("exports the selected named component as the default preview", async () => {
    expect(results.namedWrappers.length).toBeGreaterThan(0);
    for (const actual of results.namedWrappers) {
      expect(actual).toMatch(/export \{ CodeBlock as default \}/);
    }
  });

  it("rejects direct preview requests for unregistered components", async () => {
    expect(results.unknownRequests.length).toBeGreaterThan(0);
    for (const actual of results.unknownRequests) {
      await expect(actual).rejects.toThrow(/Unknown preview component/);
    }
  });

  it("compiles preview directives into imports of the selected component", async () => {
    expect(results.compiledImports.length).toBeGreaterThan(0);
    for (const actual of results.compiledImports) {
      expect(actual).toBeTruthy();
    }
  });

  it("preserves local example resolution when documentation roots overlap", () => {
    expect(results.overlappingResolution).toBe("docs/guide/Example.tsx");
  });

  it("retains existing documentation modules when roots overlap", () => {
    expect(results.overlappingModule.actual).toBe(results.overlappingModule.expected);
  });

  it("uses documentation roots when no additional roots are registered", () => {
    expect(results.unregisteredRoots.actual).toEqual(results.unregisteredRoots.expected);
  });

  it("does not register external components without explicit roots", () => {
    expect(results.registeredCount).toBe(0);
  });

  it("rejects external component paths without explicit registration", () => {
    expect(results.unregisteredReference).toBe(undefined);
  });

  it("throws when a configured component root does not exist", () => {
    expect(results.invalidRoot).toThrow(/Invalid preview-code component root/);
  });
});
