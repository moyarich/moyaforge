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
    "default documentation roots",
    "registered component key",
    "registered component base",
    "registered module path",
    "named export resolution",
    "nested component resolution",
    "local example resolution",
    "private path rejection",
    "symlink escape rejection",
    "invalid export rejection",
    "component virtual module",
    "private modules omitted",
    "direct module filter",
    "named export wrapper",
    "unknown component rejection",
    "compiled preview import",
    "overlapping root resolution",
    "overlapping root module retained",
    "default roots without registration",
    "no registered components by default",
    "unregistered external path rejection",
    "invalid root rejection",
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
        if (behavior === "default documentation roots") {
          expect(context.componentRoots).toEqual([docs]);
        }
        const plugin = createPreviewCodePlugin({
          codePreview: context,
          componentRoots: [...context.componentRoots, "ui/components"],
        });
        if (behavior === "registered component key") {
          expect(context.keysByPath.get(shared)).toBe("component-root-0/CodeBlock/CodeBlock.tsx");
        }
        if (behavior === "registered component base") {
          expect(context.basesByPath.get(shared)).toBe(components);
        }
        if (behavior === "registered module path") {
          expect(context.modules.get("component-root-0/CodeBlock/CodeBlock.tsx")).toBe(shared);
        }
        const resolveComponent = (reference) =>
          resolvePreviewCodeSource({ context, reference, authoredFile: page });

        if (behavior === "named export resolution") {
          expect(resolveComponent(
              "../../ui/components/CodeBlock/CodeBlock.tsx#CodeBlock",
            )).toBe("component-root-0/CodeBlock/CodeBlock.tsx#CodeBlock");
        }
        if (behavior === "nested component resolution") {
          expect(resolveComponent("../../ui/components/nested/Greeting.tsx")).toBe("component-root-0/nested/Greeting.tsx");
        }
        if (behavior === "local example resolution") {
          expect(resolveComponent("./Example.tsx")).toBe("docs/guide/Example.tsx");
        }
        if (behavior === "private path rejection") {
          expect(resolveComponent("../../private/Hidden.tsx")).toBe(undefined);
        }
        if (behavior === "symlink escape rejection") {
          expect(resolveComponent("../../ui/components/Secret.tsx")).toBe(undefined);
        }
        if (behavior === "invalid export rejection") {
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
        if (behavior === "component virtual module") {
          expect(code).toMatch(/component-root-0\/CodeBlock\/CodeBlock\.tsx/);
        }
        if (behavior === "private modules omitted") {
          expect(code).not.toMatch(/Hidden\.tsx|Secret\.tsx/);
        }

        const directId = plugin.resolveId(
          "virtual:moyaforge-mdx/preview-example/" +
            encodeURIComponent(
              "component-root-0/CodeBlock/CodeBlock.tsx#CodeBlock",
            ),
        );
        if (behavior === "direct module filter") {
          expect(plugin.load.filter.id.test(directId)).toBeTruthy();
        }
        if (behavior === "named export wrapper") {
          expect(await plugin.load.handler(directId)).toMatch(/export \{ CodeBlock as default \}/);
        }
        if (behavior === "unknown component rejection") {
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
        if (behavior === "compiled preview import") {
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
      if (behavior === "overlapping root resolution") {
        expect(resolvePreviewCodeSource({
            context: overlapping,
            reference: "./Example.tsx",
            authoredFile: page,
          })).toBe("docs/guide/Example.tsx");
      }
      if (behavior === "overlapping root module retained") {
        expect(overlapping.modules.get("docs/guide/Example.tsx")).toBe(join(docs, "Example.tsx"));
      }

      const noRoots = createPreviewCodeRegistry({ root, sources, pages });
      if (behavior === "default roots without registration") {
        expect(noRoots.componentRoots).toEqual([docs]);
      }
      createPreviewCodePlugin({ codePreview: noRoots });
      if (behavior === "no registered components by default") {
        expect(noRoots.registeredComponents.size).toBe(0);
      }
      if (behavior === "unregistered external path rejection") {
        expect(resolvePreviewCodeSource({
            context: noRoots,
            reference: "../../ui/components/CodeBlock/CodeBlock.tsx",
            authoredFile: page,
          })).toBe(undefined);
      }
      if (behavior === "invalid root rejection") {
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
