import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { compile } from "@mdx-js/mdx";
import { build } from "vite";
import { test } from "vitest";
import { createContentDiscovery, createMdxOptions } from "../../dist/index.js";
import { mdxRegistryPlugin } from "../../dist/vite/plugin.js";

test("excluded MDX fragments compose a single registered exercise page", async () => {
  const root = await mkdtemp(join(tmpdir(), "moyaforge-exercise-"));
  try {
    const exercise = join(root, "docs", "currency-exchange");
    await mkdir(join(exercise, ".docs"), { recursive: true });
    await mkdir(join(exercise, ".meta"), { recursive: true });
    await writeFile(
      join(exercise, "page.mdx"),
      [
        "---",
        "title: Currency Exchange",
        "---",
        "import Introduction from './.docs/introduction.mdx'",
        "import Instructions from './.docs/instructions.mdx'",
        "import Hints from './.docs/hints.mdx'",
        "import config from './.meta/config.json'",
        "",
        "# Currency Exchange",
        "",
        "{config.blurb}",
        "",
        "<Introduction />",
        "",
        "<Instructions />",
        "",
        "<Hints />",
      ].join("\n"),
    );
    const fragments = {
      introduction: "Introduction fragment sentinel",
      instructions: "Instructions fragment sentinel",
      hints: "Hints fragment sentinel",
    };
    for (const [name, body] of Object.entries(fragments)) {
      await writeFile(join(exercise, ".docs", name + ".mdx"), body);
    }
    const blurb = "Currency exchange metadata sentinel";
    await writeFile(
      join(exercise, ".meta", "config.json"),
      JSON.stringify({ blurb }),
    );
    const registry = {
      sources: {
        docs: {
          base: "docs",
          include: ["**/*.{md,mdx}", "**/.docs/**/*.mdx"],
          exclude: ["**/.docs/**", "**/.meta/**"],
          pageFiles: "all",
        },
      },
    };
    const discovery = createContentDiscovery(registry, root);
    const discovered = (await discovery.get()).registry;
    for (const pages of [
      discovered.pages,
      discovered.routes,
      discovered.navigation,
    ]) {
      assert.deepEqual(
        pages.map((page) => page.file),
        ["currency-exchange/page.mdx"],
      );
    }

    await writeFile(
      join(root, "index.html"),
      '<script type="module" src="/main.js"></script>',
    );
    await writeFile(
      join(root, "main.js"),
      [
        'import { pages } from "virtual:moyaforge-mdx/registry";',
        "globalThis.exercisePages = pages;",
      ].join("\n"),
    );
    const result = await build({
      root,
      configFile: false,
      publicDir: false,
      logLevel: "silent",
      plugins: [
        mdxRegistryPlugin({ root, registry, discovery }),
        {
          name: "test-mdx-compiler",
          enforce: "pre",
          async transform(code, id) {
            if (!id.endsWith(".mdx")) return;
            return String(
              await compile({ value: code, path: id }, createMdxOptions()),
            );
          },
        },
      ],
      build: {
        write: false,
        minify: false,
        rolldownOptions: {
          external: ["react/jsx-runtime", "@mdx-js/react"],
        },
      },
    });
    const outputs = Array.isArray(result) ? result : [result];
    const bundled = outputs
      .flatMap((output) => output.output)
      .filter((item) => item.type === "chunk")
      .map((item) => item.code)
      .join("\n");
    for (const body of [...Object.values(fragments), blurb]) {
      assert.ok(bundled.includes(body), "Missing composed content: " + body);
    }
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
