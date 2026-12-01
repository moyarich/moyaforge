import { Command } from "commander";
import { listComponents } from "../registry/list.js";

export function listComponentsCommand(): Command {
  return new Command("list")
    .description("List available registry items")
    .option("--project-dir <path>", "Consumer project directory")
    .option("--registry <source>", "Registry directory or registry.json URL")
    .action(listComponents);
}
