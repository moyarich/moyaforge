import { chmod } from "node:fs/promises";
import { builtinModules } from "node:module";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import { createTemplateDependencies } from "./scripts/template-dependencies.js";

/** Build Node entry points without relocating their package-relative assets. */
export default defineConfig({
  plugins: [
    {
      name: "template-dependencies",
      generateBundle() {
        const repository = fileURLToPath(new URL("../../", import.meta.url));
        this.emitFile({
          type: "asset",
          fileName: "template-dependencies.json",
          source:
            JSON.stringify(createTemplateDependencies(repository), null, 2) +
            "\n",
        });
      },
    },
    {
      name: "executable-cli",
      generateBundle(_options, bundle) {
        const cli = bundle["bin/moyaforge.js"];
        if (cli?.type === "chunk" && !cli.code.startsWith("#!"))
          cli.code = `#!/usr/bin/env node\n${cli.code}`;
      },
      async writeBundle() {
        await chmod(
          fileURLToPath(new URL("./dist/bin/moyaforge.js", import.meta.url)),
          0o755,
        );
      },
    },
  ],
  build: {
    ssr: true,
    target: "node22",
    minify: false,
    copyPublicDir: false,
    lib: {
      entry: {
        "bin/moyaforge": fileURLToPath(
          new URL("./src/bin/moyaforge.ts", import.meta.url),
        ),
        cli: fileURLToPath(new URL("./src/bin/cli.ts", import.meta.url)),
        index: fileURLToPath(new URL("./src/index.ts", import.meta.url)),
      },
      formats: ["es"],
      fileName: (_format, name) => `${name}.js`,
    },
    rolldownOptions: {
      output: { chunkFileNames: "chunks/[name]-[hash].js" },
      external: [
        ...builtinModules,
        ...builtinModules.map((name) => `node:${name}`),
      ],
    },
  },
});
