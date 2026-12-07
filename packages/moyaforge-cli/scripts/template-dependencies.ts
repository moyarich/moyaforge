import { readFileSync } from "node:fs";
import { resolve } from "node:path";

type Manifest = {
  name: string;
  version: string;
  engines?: Record<string, string>;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
};

/** Select scaffold requirements here; their versions belong to workspace manifests. */
const runtime = [
  "react",
  "react-dom",
  "react-router-dom",
  "@mdx-js/react",
  "@moyarich/moyaforge-mdx",
  "lucide-react",
];
const development = [
  "vite",
  "@vitejs/plugin-react",
  "@mdx-js/rollup",
  "@shikijs/rehype",
  "typescript",
  "@types/react",
  "@types/react-dom",
  "@types/node",
  "shiki",
  "csstype",
  "@moyarich/moyaforge-monaco",
  "@monaco-editor/react",
  "monaco-editor",
  "@moyarich/moyaforge-cli",
];
const internal = new Set([
  "@moyarich/moyaforge",
  "@moyarich/moyaforge-mdx",
  "@moyarich/moyaforge-monaco",
  "@moyarich/moyaforge-search-sqlite",
  "@moyarich/moyaforge-cli",
]);

export function createTemplateDependencies(repository: string) {
  const read = (path: string): Manifest =>
    JSON.parse(readFileSync(resolve(repository, path), "utf8"));
  const app = read("apps/playground/package.json");
  const versions = { ...app.dependencies, ...app.devDependencies };
  function range(name: string) {
    if (internal.has(name)) {
      const pkg = read("packages/" + name.split("/")[1] + "/package.json");
      if (
        pkg.name !== name ||
        !/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(pkg.version)
      )
        throw Error("Invalid workspace package version: " + name);
      return "^" + pkg.version;
    }
    const version = versions[name];
    if (
      !version ||
      version === "*" ||
      /^(?:workspace:|file:|link:|github:|git\+|https?:)/.test(version)
    )
      throw Error("Missing portable playground dependency range: " + name);
    return version;
  }
  const select = (names: string[]) =>
    Object.fromEntries(names.map((name) => [name, range(name)]));
  // The generated application has its own runtime requirements, independent of the CLI.
  const engines = app.engines;
  if (!engines?.node) throw Error("Missing playground Node.js requirement");
  return {
    runtime: select(runtime),
    development: select(development),
    optional: {
      package: select(["@moyarich/moyaforge"]),
      search: select(["@moyarich/moyaforge-search-sqlite"]),
    },
    engines,
  };
}
