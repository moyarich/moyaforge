import { mkdtemp, mkdir, writeFile, rm, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { compile } from "@mdx-js/mdx";
import { describe, expect, it } from "vitest";
import { createMdxOptions } from "../../../dist/index.js";
import {
  createPreviewCodeRegistry,
  createPreviewCodePlugin,
  resolvePreviewCodeSource,
} from "../../../dist/vite/plugin.js";

const sources = { docs: { base: "docs" } };
const pages = [{ source: "docs", file: "guide/page.mdx" }];

describe("component resolution", () => {
  it.each([
    "uses the documentation directory as the default component root",
    "assigns a registry key relative to the registered component root",
    "records the registered component root as the module base",
    "maps the registered component key to its source file",
    "resolves a named export from a registered component file",
    "resolves nested component files within a registered root",
    "resolves examples relative to the authored documentation page",
    "rejects component references outside registered component roots",
    "rejects symlinks that escape registered component roots",
    "rejects invalid named export identifiers",
    "includes registered components in the virtual component module",
    "omits private files and escaping symlinks from the virtual module",
    "accepts direct preview module IDs in the plugin load filter",
    "exports the selected named component as the default preview",
    "rejects direct preview requests for unregistered components",
    "compiles preview directives into imports of the selected component",
    "preserves local example resolution when documentation roots overlap",
    "retains existing documentation modules when roots overlap",
    "uses documentation roots when no additional roots are registered",
    "does not register external components without explicit roots",
    "rejects external component paths without explicit registration",
    "throws when a configured component root does not exist",
  ])("%s", async (behavior) => {
    const root = await mkdtemp(join(tmpdir(), "moyaforge-preview-roots-"));
    try {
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
        if (behavior === "uses the documentation directory as the default component root") {
          expect(context.componentRoots).toEqual([docs]);
        }
        const plugin = createPreviewCodePlugin({
          codePreview: context,
          componentRoots: [...context.componentRoots, "ui/components"],
        });
        if (behavior === "assigns a registry key relative to the registered component root") {
          expect(context.keysByPath.get(shared)).toBe("component-root-0/CodeBlock/CodeBlock.tsx");
        }
        if (behavior === "records the registered component root as the module base") {
          expect(context.basesByPath.get(shared)).toBe(components);
        }
        if (behavior === "maps the registered component key to its source file") {
          expect(context.modules.get("component-root-0/CodeBlock/CodeBlock.tsx")).toBe(shared);
        }
        const resolveComponent = (reference) =>
          resolvePreviewCodeSource({ context, reference, authoredFile: page });

        if (behavior === "resolves a named export from a registered component file") {
          expect(resolveComponent(
              "../../ui/components/CodeBlock/CodeBlock.tsx#CodeBlock",
            )).toBe("component-root-0/CodeBlock/CodeBlock.tsx#CodeBlock");
        }
        if (behavior === "resolves nested component files within a registered root") {
          expect(resolveComponent("../../ui/components/nested/Greeting.tsx")).toBe("component-root-0/nested/Greeting.tsx");
        }
        if (behavior === "resolves examples relative to the authored documentation page") {
          expect(resolveComponent("./Example.tsx")).toBe("docs/guide/Example.tsx");
        }
        if (behavior === "rejects component references outside registered component roots") {
          expect(resolveComponent("../../private/Hidden.tsx")).toBe(undefined);
        }
        if (behavior === "rejects symlinks that escape registered component roots") {
          expect(resolveComponent("../../ui/components/Secret.tsx")).toBe(undefined);
        }
        if (behavior === "rejects invalid named export identifiers") {
          expect(resolveComponent(
              "../../ui/components/CodeBlock/CodeBlock.tsx#Bad;Name",
            )).toBe(undefined);
        }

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
        if (behavior === "includes registered components in the virtual component module") {
          expect(code).toMatch(/component-root-0\/CodeBlock\/CodeBlock\.tsx/);
        }
        if (behavior === "omits private files and escaping symlinks from the virtual module") {
          expect(code).not.toMatch(/Hidden\.tsx|Secret\.tsx/);
        }

        const directId = plugin.resolveId(
          "virtual:moyaforge-mdx/preview-example/" +
            encodeURIComponent(
              "component-root-0/CodeBlock/CodeBlock.tsx#CodeBlock",
            ),
        );
        if (behavior === "accepts direct preview module IDs in the plugin load filter") {
          expect(plugin.load.filter.id.test(directId)).toBeTruthy();
        }
        if (behavior === "exports the selected named component as the default preview") {
          expect(await plugin.load.handler(directId)).toMatch(/export \{ CodeBlock as default \}/);
        }
        if (behavior === "rejects direct preview requests for unregistered components") {
          await expect(() =>
              plugin.load.handler(
                plugin.resolveId(
                  "virtual:moyaforge-mdx/preview-example/" +
                    encodeURIComponent("private/Hidden.tsx"),
                ),
              )).rejects.toThrow(/Unknown preview component/);
        }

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
        if (behavior === "compiles preview directives into imports of the selected component") {
          expect(compiled.includes(
              "virtual:moyaforge-mdx/preview-example/" +
                encodeURIComponent(
                  "component-root-0/CodeBlock/CodeBlock.tsx#CodeBlock",
                ),
            )).toBeTruthy();
        }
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
      if (behavior === "preserves local example resolution when documentation roots overlap") {
        expect(resolvePreviewCodeSource({
            context: overlapping,
            reference: "./Example.tsx",
            authoredFile: page,
          })).toBe("docs/guide/Example.tsx");
      }
      if (behavior === "retains existing documentation modules when roots overlap") {
        expect(overlapping.modules.get("docs/guide/Example.tsx")).toBe(join(docs, "Example.tsx"));
      }

      const noRoots = createPreviewCodeRegistry({ root, sources, pages });
      if (behavior === "uses documentation roots when no additional roots are registered") {
        expect(noRoots.componentRoots).toEqual([docs]);
      }
      createPreviewCodePlugin({ codePreview: noRoots });
      if (behavior === "does not register external components without explicit roots") {
        expect(noRoots.registeredComponents.size).toBe(0);
      }
      if (behavior === "rejects external component paths without explicit registration") {
        expect(resolvePreviewCodeSource({
            context: noRoots,
            reference: "../../ui/components/CodeBlock/CodeBlock.tsx",
            authoredFile: page,
          })).toBe(undefined);
      }
      if (behavior === "throws when a configured component root does not exist") {
        expect(() =>
            createPreviewCodePlugin({
              codePreview: noRoots,
              componentRoots: ["missing"],
            })).toThrow(/Invalid preview-code component root/);
      }
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });
});
