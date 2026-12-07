import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

type Dependencies = Record<string, string>;
interface TemplateDependencies {
  runtime: Dependencies;
  development: Dependencies;
  optional: { package: Dependencies; search: Dependencies };
  engines: Record<string, string>;
}

// Locate the package from source, a compiled entry point, or a bundled chunk.
function loadTemplateDependencies(): TemplateDependencies {
  let directory = dirname(fileURLToPath(import.meta.url));
  while (true) {
    try {
      const manifest = JSON.parse(
        readFileSync(join(directory, "package.json"), "utf8"),
      );
      if (manifest.name === "@moyarich/moyaforge-cli") {
        return JSON.parse(
          readFileSync(
            join(directory, "dist/template-dependencies.json"),
            "utf8",
          ),
        );
      }
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    }
    const parent = dirname(directory);
    if (parent === directory)
      throw Error(
        "Missing built MoyaForge template dependencies; build the CLI first.",
      );
    directory = parent;
  }
}

export const TEMPLATE_DEPENDENCIES = loadTemplateDependencies();
export const OPTIONAL_DEPENDENCIES = TEMPLATE_DEPENDENCIES.optional;
