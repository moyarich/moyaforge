import { Command, Option } from "commander";
import { initializeProject } from "../project/init.js";

export function initCommand(): Command {
  return new Command("init")
    .description("Configure components or scaffold a React/Vite/MDX project")
    .option("--project-dir <path>", "Consumer project directory")
    .option("--registry <source>", "Registry directory or registry.json URL")
    .option("--ui-dir <path>", "Component destination")
    .option("--docs-dir <path>", "Documentation directory (relative to --project-dir or absolute; default: docs)")
    .addOption(
      new Option("--template <template>").choices([
        "playground",
        "existing",
      ]),
    )
    .option("--search", "Enable SQLite full-text search (default for playground)")
    .option("--no-search", "Use lightweight page-title search instead of SQLite")
    .option("--dry-run", "Preview without writing")
    .option("--diff", "Show changes")
    .option("--overwrite", "Replace existing files")
    .option("--no-install", "Skip npm install")
    .action((options, command) => initializeProject({
      ...options,
      search: command.getOptionValueSource("search") === "cli" ? options.search : undefined,
    }));
}
