import { readFile, stat } from "node:fs/promises";
export const byName = (a: string, b: string) => a.localeCompare(b, "en");
export const byCodeUnit = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

export const kebab = (name: string) =>
  name.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase();

export const titleCase = (kebabName: string) =>
  kebabName
    .split("-")
    .map((part) => part[0].toUpperCase() + part.slice(1))
    .join(" ");

/** Package name from an import specifier: `@scope/pkg/deep` -> `@scope/pkg`. */
export const packageName = (specifier: string) =>
  specifier.startsWith("@")
    ? specifier.split("/").slice(0, 2).join("/")
    : specifier.split("/")[0];

export async function isFile(path: string) {
  try {
    return (await stat(path)).isFile();
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT")
      return false;
    throw error;
  }
}

/** Existence check that treats any stat failure as "missing". */
export const pathExists = (path: string) =>
  stat(path).then(
    () => true,
    () => false,
  );

export async function readJson<T>(path: string): Promise<T> {
  return JSON.parse(await readFile(path, "utf8")) as T;
}

