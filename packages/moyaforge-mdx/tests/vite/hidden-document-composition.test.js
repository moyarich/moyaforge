import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { compile } from "@mdx-js/mdx";
import { build } from "vite";
import { test } from "vitest";
import { createContentDiscovery, createMdxOptions } from "../../dist/index.js";
import { mdxRegistryPlugin } from "../../dist/vite/plugin.js";

test("excluded MDX fragments compose a single registered exercise page", async () => {
  const root = fileURLToPath(
    new URL("../fixtures/exercise-composition/", import.meta.url),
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
  for (const body of [
    "Introduction fragment sentinel",
    "Instructions fragment sentinel",
    "Hints fragment sentinel",
    "Currency exchange metadata sentinel",
  ]) {
    assert.ok(bundled.includes(body), "Missing composed content: " + body);
  }
});
