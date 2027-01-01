import { fileURLToPath } from "node:url";
import { compile } from "@mdx-js/mdx";
import { build } from "vite";
import { createContentDiscovery, createMdxOptions } from "../../dist/index.js";
import { mdxRegistryPlugin } from "../../dist/vite/plugin.js";

export function createExerciseFixture() {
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
  return { root, registry, discovery: createContentDiscovery(registry, root) };
}

export async function bundleExerciseFixture() {
  const { root, registry, discovery } = createExerciseFixture();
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
  return outputs
    .flatMap((output) => output.output)
    .filter((item) => item.type === "chunk")
    .map((item) => item.code)
    .join("\n");
}
