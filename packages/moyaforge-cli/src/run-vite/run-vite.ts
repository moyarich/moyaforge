import { resolve } from "node:path";
import { existsSync } from "node:fs";
import { spawnSync } from "node:child_process";

export async function runVite(command: "dev" | "preview", args: string[]) {
  const at = args.findIndex(arg => arg === "--project-dir" || arg.startsWith("--project-dir="));
  const inline = at >= 0 && args[at].startsWith("--project-dir=");
  const projectDir = at < 0 ? "." : inline ? args[at].slice("--project-dir=".length) : args[at + 1];
  if (!projectDir || projectDir.startsWith("--")) throw Error("--project-dir requires a path");
  const root = resolve(projectDir);
  const forwarded = args.filter((_, index) => at < 0 || (index !== at && (inline || index !== at + 1)));
  const vite = resolve(
    root,
    "node_modules/.bin",
    process.platform === "win32" ? "vite.cmd" : "vite",
  );
  if (!existsSync(vite))
    throw Error(
      "Vite is not installed. Run npm install in the consumer project.",
    );
  const config =
    !forwarded.includes("--config") &&
    existsSync(resolve(root, "moyaforge/vite.config.ts"))
      ? ["--config", "moyaforge/vite.config.ts"]
      : [];
  const result = spawnSync(
    vite,
    [...(command === "dev" ? [] : [command]), ...config, ...forwarded],
    { cwd: root, stdio: "inherit", shell: process.platform === "win32" },
  );
  if (result.error) throw result.error;
  return result.status ?? 1;
}
