export function summarizeRegistryImports(code, root) {
  return {
    static: [...code.matchAll(/import \* as \w+ from ("[^"]+")/g)].map(
      ([, path]) => JSON.parse(path).replace(root + "/", ""),
    ),
    dynamic: [...code.matchAll(/\(\) => import\(("[^"]+")\)/g)].map(
      ([, path]) => JSON.parse(path).replace(root + "/", ""),
    ),
  };
}
